/**
 * Background 翻译队列设置
 *
 * 在 Background Service Worker 中初始化和注册翻译队列
 */
import { RequestQueue } from "@/utils/request/request-queue";
import { BatchQueue } from "@/utils/request/batch-queue";
import { aiTranslate, translateWithProvider } from "@/utils/host/translate/api";
import {
  BatchTranslationResultMismatchError,
  buildBatchTranslationText,
  parseBatchTranslationResult,
} from "@/utils/host/translate/batch";
import { db, initializeDatabase, cleanupExpiredCache } from "@/utils/db/dexie/db";
import { logger } from "@/utils/logger";
import { storage } from "#imports";
import type { Config } from "@/types/config/config";
import type { LLMProviderConfig, TranslateProviderConfig } from "@/types/config/provider";
import { isLLMProviderConfig } from "@/types/config/provider";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";
import { isOpenRouterFreeModel } from "@/utils/providers/openrouter";
import {
  attachRequestErrorMeta,
  getRetryAfterMs,
  isRateLimitError,
  toUserFacingRequestError,
  type RequestError,
} from "@/utils/request/retry-policy";

const OPENROUTER_FREE_REQUEST_RATE = 0.25;
const OPENROUTER_FREE_REQUEST_CAPACITY = 1;

// 全局队列实例
let requestQueue: RequestQueue | null = null;
let batchQueue: BatchQueue<LLMTranslateBatchData, string> | null = null;
let openRouterFreeRequestQueue: RequestQueue | null = null;
let openRouterFreeCooldownUntil = 0;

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

  // 创建通用请求队列（用于非 LLM API 和非免费模型摘要）
  requestQueue = new RequestQueue({
    capacity: config.translate.requestQueueConfig.capacity,
    rate: config.translate.requestQueueConfig.rate,
    timeoutMs: 30_000,
    maxRetries: 3,
    baseRetryDelayMs: 1_000,
  });
  openRouterFreeRequestQueue?.clear();
  openRouterFreeRequestQueue = new RequestQueue({
    capacity: OPENROUTER_FREE_REQUEST_CAPACITY,
    rate: OPENROUTER_FREE_REQUEST_RATE,
    timeoutMs: 30_000,
    maxRetries: 0,
    baseRetryDelayMs: 4_000,
  });
  openRouterFreeCooldownUntil = 0;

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
    executeBatch: async (items, _batchKey) => {
      const combinedText = buildBatchTranslationText(items.map(item => item.text));

      const providerConfig = items[0].providerConfig;
      const translate = () => aiTranslate(
        combinedText,
        items[0].langConfig,
        providerConfig,
        items[0].context,
      );
      const result = isOpenRouterFreeModel(providerConfig)
        ? await executeOpenRouterFreeRequest(translate)
        : await translate();

      return parseBatchTranslationResult(result, items.length);
    },
    onError: (error, context) => {
      if (error instanceof BatchTranslationResultMismatchError) {
        logger.warn(
          `[BatchQueue] 批量结果未按条目返回，已回退逐条翻译 (key: ${context.batchKey}):`,
          error,
        );
        return;
      }
      logger.error(`[BatchQueue] 批处理失败 (key: ${context.batchKey}):`, error);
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
  if (!requestQueue || !batchQueue) {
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
  } else {
    // DeepLX 等非 LLM API 使用通用请求队列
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

  const generateSummary = async () => {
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
  };

  const summary = isOpenRouterFreeModel(providerConfig)
    ? await executeOpenRouterFreeRequest(generateSummary, cacheKey)
    : await requestQueue.enqueue(generateSummary, Date.now(), cacheKey);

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
 * 更新队列配置。
 *
 * 非 LLM Provider 使用通用请求队列；LLM 翻译额外经过批处理队列，
 * OpenRouter 免费模型再经过专用节流队列。
 */
export function updateQueueConfig(config: {
  requestQueue?: Partial<Parameters<RequestQueue["setQueueOptions"]>[0]>;
  batchQueue?: Partial<Parameters<BatchQueue<LLMTranslateBatchData, string>["setBatchConfig"]>[0]>;
}) {
  if (config.requestQueue && requestQueue) {
    requestQueue.setQueueOptions(config.requestQueue);
  }
  if (config.batchQueue && batchQueue) {
    batchQueue.setBatchConfig(config.batchQueue);
  }
}

async function executeOpenRouterFreeRequest<T>(request: () => Promise<T>, dedupeKey?: string): Promise<T> {
  const cooldownError = getOpenRouterFreeCooldownError();
  if (cooldownError) throw cooldownError;

  if (!openRouterFreeRequestQueue) return request();

  return openRouterFreeRequestQueue.enqueue(async () => {
    const queuedCooldownError = getOpenRouterFreeCooldownError();
    if (queuedCooldownError) throw queuedCooldownError;

    try {
      return await request();
    } catch (error) {
      if (isRateLimitError(error)) {
        const cooldownMs = Math.max(1_000, getRetryAfterMs(error));
        openRouterFreeCooldownUntil = Date.now() + cooldownMs;
      }
      throw error;
    }
  }, Date.now(), dedupeKey);
}

function getOpenRouterFreeCooldownError(): RequestError | undefined {
  const remainingMs = openRouterFreeCooldownUntil - Date.now();
  if (remainingMs <= 0) {
    openRouterFreeCooldownUntil = 0;
    return undefined;
  }

  return toUserFacingRequestError(
    attachRequestErrorMeta(new Error("openrouter-free cooldown"), {
      provider: "openrouter",
      kind: "rate-limit",
      isRetryable: true,
      retryAfterMs: remainingMs,
    }),
    "openrouter",
  );
}
