import type { APIProviderConfig, LLMProviderConfig, ProvidersConfig, ProviderConfig } from "@/types/config/provider";
import { isAPIProviderConfig, isLLMProviderConfig } from "@/types/config/provider";

/**
 * 从 providersConfig 中提取 API provider（需 API Key）
 */
export function getAPIProvidersConfig(providers: ProvidersConfig): APIProviderConfig[] {
  return providers.filter(isAPIProviderConfig);
}

/**
 * 从 providersConfig 中提取 LLM provider
 */
export function getLLMProvidersConfig(providers: ProvidersConfig): LLMProviderConfig[] {
  return providers.filter(isLLMProviderConfig) as LLMProviderConfig[];
}

/**
 * 获取已启用的 LLM provider
 */
export function getEnabledLLMProvidersConfig(providers: ProvidersConfig): LLMProviderConfig[] {
  return providers.filter((p): p is LLMProviderConfig => p.enabled && isLLMProviderConfig(p));
}

/**
 * 按 ID 查找 provider
 */
export function getProviderConfigById<T extends ProviderConfig>(providers: T[], id: string): T | undefined {
  return providers.find(p => p.id === id);
}
