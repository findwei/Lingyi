/**
 * 灵译 翻译 API 调用层
 *
 * 核心逻辑：
 * 1. 接收翻译请求（文本 + 语言配置 + Provider 配置）
 * 2. 构建 System Prompt + User Prompt
 * 3. 调用 AI SDK generateText
 * 4. 返回翻译结果
 */
import type { LLMProviderConfig } from "@/types/config/provider";
import { generateText } from "ai";
import { getModelById } from "@/utils/providers/model";
import { getTopLevelReasoning } from "@/utils/providers/reasoning";
import { assertProviderConfigured } from "@/utils/providers/provider-readiness";
import { getTranslatePrompt } from "@/utils/prompts/translate";
import { logger } from "@/utils/logger";
import { toUserFacingRequestError } from "@/utils/request/retry-policy";

/**
 * 执行 LLM 翻译（非流式，用于批处理）
 *
 * @param text 待翻译文本
 * @param langConfig 语言配置（sourceCode, targetCode）
 * @param providerConfig Provider 配置
 * @param promptContext Prompt 上下文（webTitle, webSummary 等）
 * @returns 翻译结果文本
 */
export async function aiTranslate(
  text: string,
  langConfig: { sourceCode: string; targetCode: string },
  providerConfig: LLMProviderConfig,
  promptContext?: Record<string, string>,
): Promise<string> {
  assertProviderConfigured(providerConfig);
  const model = await getModelById(providerConfig.id);
  const reasoning = getTopLevelReasoning(providerConfig);

  // 构建 System Prompt + User Prompt
  const { systemPrompt, prompt } = await getTranslatePrompt(
    langConfig.targetCode,
    text,
    promptContext,
  );

  try {
    const { text: translatedText } = await generateText({
      model,
      system: systemPrompt,
      prompt,
      reasoning,
      maxRetries: 0, // 禁用 AI SDK 内置重试，由 RequestQueue 管理
    });

    return translatedText;
  } catch (error) {
    const requestError = toUserFacingRequestError(error, providerConfig.provider);
    logger.error("[aiTranslate] 翻译失败:", requestError);
    throw requestError;
  }
}
