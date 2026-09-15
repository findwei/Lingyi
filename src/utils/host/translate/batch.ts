/**
 * LLM 批量翻译的输入和输出协议。
 *
 * 使用带编号的标签而不是裸分隔线，避免模型把分隔线当成普通 Markdown 内容处理。
 */
export const BATCH_TRANSLATION_TAG_PREFIX = "lingyi-translation-item";

const LEGACY_BATCH_SEPARATOR_PATTERN = /\n{2,}\s*---\s*\n{2,}/;

/** 批量结果无法安全映射到输入条目时抛出的错误。 */
export class BatchTranslationResultMismatchError extends Error {
  constructor(expectedCount: number, actualCount: number) {
    super(`Batch translation result count mismatch: expected ${expectedCount}, got ${actualCount}`);
    this.name = "BatchTranslationResultMismatchError";
  }
}

/**
 * 构建带编号标签的批量翻译输入。
 *
 * @param texts 待翻译文本列表
 * @returns 发送给模型的批量文本
 */
export function buildBatchTranslationText(texts: string[]): string {
  return texts
    .map(
      (text, index) =>
        `<${BATCH_TRANSLATION_TAG_PREFIX}-${index}>\n${text}\n</${BATCH_TRANSLATION_TAG_PREFIX}-${index}>`,
    )
    .join("\n\n");
}

/**
 * 判断文本是否使用批量翻译协议。
 *
 * @param text 待检查文本
 * @returns 是否包含批量条目标记
 */
export function isBatchTranslationText(text: string): boolean {
  return text.includes(`<${BATCH_TRANSLATION_TAG_PREFIX}-`);
}

/**
 * 解析模型返回的批量翻译结果。
 *
 * 优先按编号标签解析，并按编号恢复输入顺序；同时兼容旧版分隔符格式，
 * 便于已有请求在短时间内平滑过渡。无法可靠映射时必须抛错，交由队列逐条回退。
 *
 * @param result 模型返回文本
 * @param expectedCount 期望的翻译条目数
 * @returns 按输入顺序排列的翻译结果
 * @throws 当结果无法安全映射到每个输入条目时抛出异常
 */
export function parseBatchTranslationResult(result: string, expectedCount: number): string[] {
  if (!Number.isInteger(expectedCount) || expectedCount < 1) {
    throw new Error(`Invalid batch item count: ${expectedCount}`);
  }

  const normalizedResult = result.replace(/\r\n?/g, "\n").trim();
  if (!normalizedResult) {
    throw new BatchTranslationResultMismatchError(expectedCount, 0);
  }

  const taggedResults = parseTaggedResults(normalizedResult, expectedCount);
  if (taggedResults) return taggedResults;

  // 单条回退请求无需依赖模型保留标签。
  if (expectedCount === 1) return [normalizedResult];

  const legacyResults = normalizedResult
    .split(LEGACY_BATCH_SEPARATOR_PATTERN)
    .map(part => part.trim());
  if (legacyResults.length === expectedCount && legacyResults.every(Boolean)) {
    return legacyResults;
  }

  const actualCount = legacyResults.length === 1 ? 1 : legacyResults.length;
  throw new BatchTranslationResultMismatchError(expectedCount, actualCount);
}

function parseTaggedResults(result: string, expectedCount: number): string[] | null {
  const tagPattern = new RegExp(
    `<${BATCH_TRANSLATION_TAG_PREFIX}-(\\d+)>([\\s\\S]*?)</${BATCH_TRANSLATION_TAG_PREFIX}-\\1>`,
    "g",
  );
  const matches = Array.from(result.matchAll(tagPattern));
  if (matches.length !== expectedCount) return null;

  const results: Array<string | undefined> = Array.from({ length: expectedCount });
  for (const match of matches) {
    const index = Number(match[1]);
    const translation = match[2].trim();
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= expectedCount ||
      results[index] !== undefined ||
      !translation
    ) {
      return null;
    }
    results[index] = translation;
  }

  if (results.some(resultItem => resultItem === undefined)) return null;
  return results as string[];
}
