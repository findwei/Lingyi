import type { LLMProviderConfig, ProviderConfig } from "@/types/config/provider";
import { aiTranslate } from "./ai";
import { deeplxTranslate } from "./deeplx";

/** 根据 provider 类型分发到对应翻译实现。 */
export async function translateWithProvider(
  text: string,
  langConfig: { sourceCode: string; targetCode: string },
  providerConfig: ProviderConfig,
  context?: Record<string, string>,
): Promise<string> {
  switch (providerConfig.provider) {
    case "deeplx":
      return deeplxTranslate(text, langConfig, providerConfig);
    case "deepl":
      throw new Error("DeepL 官方 API 暂未接入，请先使用 DeepLX 或 LLM Provider");
    default:
      return aiTranslate(text, langConfig, providerConfig as LLMProviderConfig, context);
  }
}

export { aiTranslate } from "./ai";
export { deeplxTranslate } from "./deeplx";
