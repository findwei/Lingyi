export * from "./constants";
export * from "./schemas";

import type {
  APIProviderConfig,
  CustomLLMProviderConfig,
  LLMProviderConfig,
  NonAPIProviderConfig,
  NonCustomLLMProviderConfig,
  ProviderConfig,
  PureAPIProviderConfig,
  TranslateProviderConfig,
} from "./schemas";
import {
  isTranslateProvider, isLLMProvider, isNonAPIProvider, isAPIProvider,
  isCustomLLMProvider, isNonCustomLLMProvider, isPureTranslateProvider,
  isPureAPIProvider, supportsTopLevelReasoning,
} from "./constants";

/** Type inference helpers — narrow ProviderConfig to specific subtypes */
export function isTranslateProviderConfig(c: ProviderConfig): c is TranslateProviderConfig { return isTranslateProvider(c.provider); }
export function isLLMProviderConfig(c: ProviderConfig): c is LLMProviderConfig { return isLLMProvider(c.provider); }
export function isNonAPIProviderConfig(c: ProviderConfig): c is NonAPIProviderConfig { return isNonAPIProvider(c.provider); }
export function isAPIProviderConfig(c: ProviderConfig): c is APIProviderConfig { return isAPIProvider(c.provider); }
export function isCustomLLMProviderConfig(c: ProviderConfig): c is CustomLLMProviderConfig { return isCustomLLMProvider(c.provider); }
export function isNonCustomLLMProviderConfig(c: ProviderConfig): c is NonCustomLLMProviderConfig { return isNonCustomLLMProvider(c.provider); }
export function isPureAPIProviderConfig(c: ProviderConfig): c is PureAPIProviderConfig { return isPureAPIProvider(c.provider); }
export function isPureTranslateProviderConfig(c: ProviderConfig): c is NonAPIProviderConfig | PureAPIProviderConfig {
  return isTranslateProvider(c.provider) && isPureTranslateProvider(c.provider);
}
export function isTopLevelReasoningProviderConfig(c: ProviderConfig): c is LLMProviderConfig { return supportsTopLevelReasoning(c.provider); }

export { DEFAULT_AZURE_API_MODE } from "./provider-specific-settings";
export type { AzureApiMode } from "./provider-specific-settings";
