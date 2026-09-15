/**
 * 翻译 Prompt 构建器
 *
 * 根据目标语言、待翻译文本、上下文信息，生成 System Prompt 和 User Prompt
 */
import { BATCH_TRANSLATION_TAG_PREFIX, isBatchTranslationText } from "@/utils/host/translate/batch";

/**
 * 获取翻译 Prompt
 *
 * @param targetLang 目标语言代码（如 "cmn", "eng"）
 * @param text 待翻译文本
 * @param context 上下文信息（可选）
 * @returns { systemPrompt, prompt }
 */
export async function getTranslatePrompt(
  targetLang: string,
  text: string,
  context?: Record<string, string>
): Promise<{ systemPrompt: string; prompt: string }> {
  const targetLangName = getLanguageName(targetLang);

  const batchInstruction = isBatchTranslationText(text)
    ? `When the input contains <${BATCH_TRANSLATION_TAG_PREFIX}-N> tags, treat each tagged block as an independent item. Preserve every opening and closing tag exactly, keep the item numbers and order, translate only the text inside each tag, and return exactly one translated item for each input tag with no text outside the tags.`
    : "";
  const systemPrompt = [
    `You are a professional translator. Translate the following text to ${targetLangName}. Preserve the original meaning, tone, and style. Do not add any explanations or notes.`,
    batchInstruction,
  ].filter(Boolean).join(" ");

  let prompt = text;

  // 如果有上下文，附加到 prompt 开头
  if (context) {
    const contextParts: string[] = [];
    if (context.webTitle) contextParts.push(`Web Title: ${context.webTitle}`);
    if (context.webSummary) contextParts.push(`Context: ${context.webSummary}`);

    if (contextParts.length > 0) {
      prompt = `${contextParts.join("\n")}\n\n---\n\nText to translate:\n${text}`;
    }
  }

  return { systemPrompt, prompt };
}

/**
 * 语言代码转语言名称
 */
function getLanguageName(code: string): string {
  const map: Record<string, string> = {
    cmn: "Chinese (Mandarin)",
    eng: "English",
    jpn: "Japanese",
    kor: "Korean",
    fra: "French",
    deu: "German",
    spa: "Spanish",
    rus: "Russian",
    ara: "Arabic",
    por: "Portuguese",
    ita: "Italian",
    nld: "Dutch",
    pol: "Polish",
    tur: "Turkish",
    vie: "Vietnamese",
    tha: "Thai",
    ind: "Indonesian",
    hin: "Hindi",
  };

  return map[code] || code;
}
