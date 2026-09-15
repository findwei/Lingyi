/**
 * AI SDK Model 工厂
 *
 * 根据 provider ID 和 storage.local 中的配置构建 LanguageModelV1 实例，
 * 供 generateText / streamText 使用。
 */
import type { Config } from "@/types/config/config";
import type { LLMProviderConfig } from "@/types/config/provider";
import {
  isCustomLLMProvider,
  DEFAULT_AZURE_API_MODE,
  type AzureApiMode,
} from "@/types/config/provider";
import { createAlibaba } from "@ai-sdk/alibaba";
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createAzure } from "@ai-sdk/azure";
import { createCerebras } from "@ai-sdk/cerebras";
import { createCohere } from "@ai-sdk/cohere";
import { createDeepInfra } from "@ai-sdk/deepinfra";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createFireworks } from "@ai-sdk/fireworks";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createHuggingFace } from "@ai-sdk/huggingface";
import { createMistral } from "@ai-sdk/mistral";
import { createMoonshotAI } from "@ai-sdk/moonshotai";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createPerplexity } from "@ai-sdk/perplexity";
import { createReplicate } from "@ai-sdk/replicate";
import { createTogetherAI } from "@ai-sdk/togetherai";
import { createVercel } from "@ai-sdk/vercel";
import { createXai } from "@ai-sdk/xai";
import { createOllama } from "ai-sdk-ollama";
import { storage } from "#imports";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";
import { getLLMProvidersConfig, getProviderConfigById } from "@/utils/config/helpers";
import { assertProviderConfigured } from "./provider-readiness";

/** AI SDK create 函数映射 */
const CREATE_AI_MAPPER = {
  atlascloud: createOpenAICompatible,
  siliconflow: createOpenAICompatible,
  tensdaq: createOpenAICompatible,
  volcengine: createOpenAICompatible,
  "openai-compatible": createOpenAICompatible,
  openrouter: createOpenAICompatible,
  minimax: createOpenAICompatible,
  mimo: createOpenAICompatible,
  openai: createOpenAI,
  azure: createAzure,
  deepseek: createDeepSeek,
  google: createGoogleGenerativeAI,
  anthropic: createAnthropic,
  xai: createXai,
  bedrock: createAmazonBedrock,
  groq: createGroq,
  deepinfra: createDeepInfra,
  mistral: createMistral,
  togetherai: createTogetherAI,
  cohere: createCohere,
  fireworks: createFireworks,
  cerebras: createCerebras,
  replicate: createReplicate,
  perplexity: createPerplexity,
  vercel: createVercel,
  ollama: createOllama,
  alibaba: createAlibaba,
  moonshotai: createMoonshotAI,
  huggingface: createHuggingFace,
} as const;

// ── helpers ──

function resolveModelId(config: LLMProviderConfig["model"]): string | null {
  if (!config) return null;
  return config.isCustomModel ? config.customModel : config.model;
}

function compactObject(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null));
}

function getAzureApiMode(config: LLMProviderConfig): AzureApiMode {
  if (config.provider !== "azure") return DEFAULT_AZURE_API_MODE;
  const settings = (config as any).providerSpecificSettings;
  return settings?.apiMode ?? DEFAULT_AZURE_API_MODE;
}

/** 按 provider ID 构建 LanguageModelV1 */
async function getLanguageModelById(providerId: string) {
  const config = await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`);
  if (!config) throw new Error("Config not found");

  const llmProviders = getLLMProvidersConfig(config.providersConfig);
  const providerConfig = getProviderConfigById(llmProviders, providerId);
  if (!providerConfig) throw new Error(`Provider "${providerId}" not found`);
  assertProviderConfigured(providerConfig);

  const { provider: providerType, apiKey, baseURL, headers } = providerConfig as any;
  const cleanedHeaders = compactObject(headers ?? {});

  const createFn = CREATE_AI_MAPPER[providerType as keyof typeof CREATE_AI_MAPPER];
  if (!createFn) throw new Error(`Unsupported provider type: ${providerType}`);

  const provider = isCustomLLMProvider(providerType)
    ? createFn({
        name: providerType,
        baseURL: baseURL ?? "",
        ...(apiKey && { apiKey }),
        ...(Object.keys(cleanedHeaders).length > 0 && { headers: cleanedHeaders }),
      } as any)
    : createFn({
        ...(baseURL && { baseURL }),
        ...(apiKey && { apiKey }),
        ...(Object.keys(cleanedHeaders).length > 0 && { headers: cleanedHeaders }),
      } as any);

  const modelId = resolveModelId(providerConfig.model);
  if (!modelId) throw new Error("Model ID is required");

  if (providerType === "azure" && getAzureApiMode(providerConfig) === "chat") {
    return (provider as ReturnType<typeof createAzure>).chat(modelId);
  }

  if (providerType === "ollama") {
    return (provider as ReturnType<typeof createOllama>).languageModel(modelId, { think: false });
  }

  return (provider as any).languageModel(modelId);
}

/** 对外暴露的 model 获取函数 */
export async function getModelById(providerId: string) {
  return getLanguageModelById(providerId);
}
