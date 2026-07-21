/**
 * Background 翻译队列设置
 *
 * 在 Background Service Worker 中初始化和注册翻译队列
 */
import { RequestQueue } from "@/utils/request/request-queue";
import { BatchQueue } from "@/utils/request/batch-queue";
import { aiTranslate, translateWithProvider } from "@/utils/host/translate/api";
import { microsoftTranslateBatch } from "@/utils/host/translate/api/microsoft";
import { db, initializeDatabase, cleanupExpiredCache } from "@/utils/db/dexie/db";
import { logger } from "@/utils/logger";
import { storage } from "#imports";
import type { Config } from "@/types/config/config";
import type { LLMProviderConfig, TranslateProviderConfig } from "@/types/config/provider";
import { isLLMProviderConfig } from "@/types/config/provider";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";

// 全局队列实例
let requestQueue: RequestQueue | null = null;
let googleTranslateQueue: RequestQueue | null = null;
let microsoftTranslateQueue: RequestQueue | null = null;
let batchQueue: BatchQueue<LLMTranslateBatchData, string> | null = null;
let microsoftBatchQueue: BatchQueue<TranslateBatchData, string> | null = null;

// Google Translate 和 Microsoft Translator 的硬编码并发限制（防止账号被封）
const NON_API_PROVIDER_QUEUE_CONFIG = {
  capacity: 3,  // 最多 3 个并发请求
  rate: 2,      // 每秒 2 个请求
  timeoutMs: 30_000,
  maxRetries: 3,
  baseRetryDelayMs: 1_000,
};

interface TranslateBatchData {
  text: string;
  langConfig: { sourceCode: string; targetCode: string };
  providerConfig: TranslateProviderConfig;
  context?: Record<string, string>;
  hash?: string;
}

type LLMTranslateBatchData = TranslateBatchData & {
  providerConfig: LLMProviderConfig;
};

/**
 * 初始化翻译队列
 */
export async function initializeTranslationQueues(initialConfig?: Config) {
  // 初始化数据库
  await initializeDatabase();

  // 读取配置
  const config = initialConfig ?? await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`);
  if (!config) {
    logger.error("[TranslationQueues] 无法读取配置");
    return;
  }

  // 创建请求队列（用于 LLM 和其他 API provider）
  requestQueue = new RequestQueue({
    capacity: config.translate.requestQueueConfig.capacity,
    rate: config.translate.requestQueueConfig.rate,
    timeoutMs: 30_000,
    maxRetries: 3,
    baseRetryDelayMs: 1_000,
  });

  // 创建 Google Translate 专用队列（硬编码限制，防止账号被封）
  googleTranslateQueue = new RequestQueue(NON_API_PROVIDER_QUEUE_CONFIG);

  // 创建 Microsoft Translator 专用队列（硬编码限制，防止账号被封）
  microsoftTranslateQueue = new RequestQueue(NON_API_PROVIDER_QUEUE_CONFIG);

  // 创建批处理队列
  batchQueue = new BatchQueue<LLMTranslateBatchData, string>({
    maxCharactersPerBatch: config.translate.batchQueueConfig.maxCharactersPerBatch,
    maxItemsPerBatch: config.translate.batchQueueConfig.maxItemsPerBatch,
    batchDelay: 100,
    maxRetries: 3,
    getBatchKey: (data) => {
      const key = `${data.langConfig.sourceCode}-${data.langConfig.targetCode}-${data.providerConfig.id}`;
      return key;
    },
    getCharacters: (data) => data.text.length,
    executeBatch: async (items, batchKey) => {
      // 合并文本
      const combinedText = items.map(item => item.text).join("\n\n---\n\n");

      // 调用 AI 翻译
      const result = await aiTranslate(
        combinedText,
        items[0].langConfig,
        items[0].providerConfig,
        items[0].context
      );

      // 拆分结果
      const parts = result.split(/\n\n---\n\n/);
      return parts.map(part => part.trim());
    },
    onError: (error, context) => {
      logger.error(`[BatchQueue] 批处理失败 (key: ${context.batchKey}):`, error);
    },
  });

  // 创建 Microsoft 免费翻译批处理队列
  // 注意：Microsoft Edge 免费 token 限速严格（~10 req/min），必须使用保守的 microsoftTranslateQueue
  // batchDelay 拉长、批次缩小，避免触发 429
  microsoftBatchQueue = new BatchQueue<TranslateBatchData, string>({
    maxCharactersPerBatch: Math.min(config.translate.batchQueueConfig.maxCharactersPerBatch, 1500),
    maxItemsPerBatch: Math.min(config.translate.batchQueueConfig.maxItemsPerBatch, 3),
    batchDelay: 500,
    maxRetries: 0,
    getBatchKey: (data) => `${data.providerConfig.id}-${data.langConfig.sourceCode}-${data.langConfig.targetCode}`,
    getCharacters: (data) => data.text.length,
    executeBatch: async (items, batchKey) => {
      if (!microsoftTranslateQueue) throw new Error("Translation queues not initialized");
      return microsoftTranslateQueue.enqueue(
        () => microsoftTranslateBatch(items.map(item => item.text), items[0].langConfig),
        Date.now(),
        `microsoft-batch:${batchKey}:${items.map(item => item.hash ?? item.text).join("|")}`,
      );
    },
    onError: (error, context) => {
      logger.error(`[MicrosoftBatchQueue] 批处理失败 (key: ${context.batchKey}):`, error);
    },
  });

  // 定期清理过期缓存
  setInterval(() => {
    cleanupExpiredCache();
  }, 60 * 60 * 1000); // 每小时清理一次

  logger.info("[TranslationQueues] 翻译队列已初始化");
}

/**
 * 加入翻译请求队列
 */
export async function enqueueTranslateRequest(data: TranslateBatchData): Promise<string> {
  if (!requestQueue || !batchQueue || !microsoftBatchQueue || !googleTranslateQueue || !microsoftTranslateQueue) {
    throw new Error("Translation queues not initialized");
  }

  if (data.langConfig.sourceCode === data.langConfig.targetCode) {
    logger.info("[Translation] 源语言与目标语言相同，跳过接口调用");
    return data.text;
  }

  const cacheKey = data.hash ?? await generateRequestHash(data);

  // 检查缓存
  const cached = await db.translationCache.get(cacheKey);
  if (cached) {
    logger.info(`[Translation] 缓存命中: ${cacheKey.substring(0, 8)}`);
    return cached.translation;
  }

  // 根据 provider 类型选择队列
  let result: string;

  if (isLLMProviderConfig(data.providerConfig)) {
    // LLM provider 使用批处理队列
    result = await batchQueue.enqueue({ ...data, providerConfig: data.providerConfig });
  } else if (data.providerConfig.provider === "microsoft-translate") {
    // Microsoft Translator 使用专用批处理队列
    result = await microsoftBatchQueue.enqueue({ ...data, hash: cacheKey });
  } else if (data.providerConfig.provider === "google-translate") {
    // Google Translate 使用专用队列（硬编码限制）
    result = await googleTranslateQueue.enqueue(async () => {
      return translateWithProvider(
        data.text,
        data.langConfig,
        data.providerConfig,
        data.context
      );
    }, Date.now(), cacheKey);
  } else {
    // 其他 provider 使用通用请求队列
    result = await requestQueue.enqueue(async () => {
      return translateWithProvider(
        data.text,
        data.langConfig,
        data.providerConfig,
        data.context
      );
    }, Date.now(), cacheKey);
  }

  // 写入缓存
  await db.translationCache.put({
    key: cacheKey,
    translation: result,
    createdAt: new Date(),
  });

  return result;
}

async function generateRequestHash(data: TranslateBatchData): Promise<string> {
  const raw = `${data.text}|${data.langConfig.sourceCode}|${data.langConfig.targetCode}|${data.providerConfig.id}`;
  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 获取或生成文章摘要
 */
export async function getOrGenerateSummary(
  url: string,
  title: string,
  content: string,
  providerConfig: LLMProviderConfig
): Promise<string> {
  if (!requestQueue) {
    throw new Error("Translation queues not initialized");
  }

  const cacheKey = `summary-${url}`;

  // 检查缓存
  const cached = await db.articleSummaryCache.get(cacheKey);
  if (cached) {
    return cached.summary;
  }

  // 生成摘要（使用 AI SDK）
  const summary = await requestQueue.enqueue(async () => {
    const { generateText } = await import("ai");
    const { getModelById } = await import("@/utils/providers/model");

    const model = await getModelById(providerConfig.id);
    const { text } = await generateText({
      model,
      system: "You are a summarization assistant. Create a concise summary of the following web page content in 2-3 sentences.",
      prompt: `Title: ${title}\n\nContent: ${content.substring(0, 4000)}`,
      maxRetries: 0,
    });

    return text;
  }, Date.now(), cacheKey);

  // 写入缓存
  await db.articleSummaryCache.put({
    key: cacheKey,
    summary,
    createdAt: new Date(),
  });

  return summary;
}

export function updateTranslationQueuesFromConfig(config: Config) {
  updateQueueConfig({
    requestQueue: {
      capacity: config.translate.requestQueueConfig.capacity,
      rate: config.translate.requestQueueConfig.rate,
    },
    batchQueue: {
      maxCharactersPerBatch: config.translate.batchQueueConfig.maxCharactersPerBatch,
      maxItemsPerBatch: config.translate.batchQueueConfig.maxItemsPerBatch,
    },
  });
}

/**
 * 更新队列配置
 *
 * 注意：Google Translate 和 Microsoft Translator 使用硬编码的并发限制，
 * 不受用户配置影响，以防止账号被封。
 */
export function updateQueueConfig(config: {
  requestQueue?: Partial<Parameters<RequestQueue["setQueueOptions"]>[0]>;
  batchQueue?: Partial<Parameters<BatchQueue<LLMTranslateBatchData, string>["setBatchConfig"]>[0]>;
}) {
  if (config.requestQueue && requestQueue) {
    // 只更新通用请求队列（LLM 和其他 API provider）
    requestQueue.setQueueOptions(config.requestQueue);
    // Google Translate 和 Microsoft Translator 使用硬编码限制，不更新
  }
  if (config.batchQueue && batchQueue) {
    batchQueue.setBatchConfig(config.batchQueue);
    microsoftBatchQueue?.setBatchConfig(config.batchQueue);
  }
}
