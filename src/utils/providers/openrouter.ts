import type { LLMProviderConfig } from "@/types/config/provider";

/** 判断 Provider 当前是否使用 OpenRouter 免费模型路由。 */
export function isOpenRouterFreeModel(providerConfig: LLMProviderConfig): boolean {
  if (providerConfig.provider !== "openrouter") return false;

  const modelId = providerConfig.model.isCustomModel
    ? providerConfig.model.customModel
    : providerConfig.model.model;
  if (!modelId) return false;

  const normalizedModelId = modelId.trim().toLowerCase();
  return normalizedModelId === "openrouter/free" || normalizedModelId.endsWith(":free");
}
