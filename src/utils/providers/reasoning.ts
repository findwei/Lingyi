import type { LLMProviderConfig } from "@/types/config/provider";
import { isTopLevelReasoningProviderConfig } from "@/types/config/provider";

/**
 * 获取 provider 的顶层 reasoning 参数
 * 仅 OpenAI / DeepSeek / Anthropic / Groq 等支持 reasoning 的 provider 有效
 */
export function getTopLevelReasoning(config: LLMProviderConfig) {
  if (!isTopLevelReasoningProviderConfig(config)) return undefined;
  return (config as any).reasoning;
}
