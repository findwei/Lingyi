import type { LLMProviderConfig } from "@/types/config/provider";

type ProviderReadinessInput = {
  provider?: string;
  apiKey?: string;
};

/** 判断 OpenRouter 是否需要用户完成首次配置。 */
export function isOpenRouterSetupRequired(provider: ProviderReadinessInput | undefined): boolean {
  return provider?.provider === "openrouter" && !provider.apiKey?.trim();
}

/** 在进入 AI SDK 前阻断缺少 OpenRouter Key 的请求，并给出设置路径。 */
export function assertProviderConfigured(provider: LLMProviderConfig): void {
  if (!isOpenRouterSetupRequired(provider)) return;

  throw new Error(
    "OpenRouter API Key 未配置。请打开设置 → 模型与引擎，填写 API Key，并选择 openrouter/free 或其他 :free 模型。",
  );
}
