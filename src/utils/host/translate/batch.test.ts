import { describe, expect, it } from "vitest";
import {
  BATCH_TRANSLATION_TAG_PREFIX,
  BatchTranslationResultMismatchError,
  buildBatchTranslationText,
  parseBatchTranslationResult,
} from "./batch";

describe("batch translation protocol", () => {
  it("test_buildBatchTranslationText_marksEveryItem", () => {
    const result = buildBatchTranslationText(["First paragraph", "Second paragraph"]);

    expect(result).toContain(`<${BATCH_TRANSLATION_TAG_PREFIX}-0>`);
    expect(result).toContain("First paragraph");
    expect(result).toContain(`<${BATCH_TRANSLATION_TAG_PREFIX}-1>`);
    expect(result).toContain("Second paragraph");
  });

  it("test_parseBatchTranslationResult_readsTaggedItemsInInputOrder", () => {
    const result = parseBatchTranslationResult(
      [
        `<${BATCH_TRANSLATION_TAG_PREFIX}-1>第二段</${BATCH_TRANSLATION_TAG_PREFIX}-1>`,
        `<${BATCH_TRANSLATION_TAG_PREFIX}-0>第一段</${BATCH_TRANSLATION_TAG_PREFIX}-0>`,
      ].join("\n"),
      2,
    );

    expect(result).toEqual(["第一段", "第二段"]);
  });

  it("test_parseBatchTranslationResult_acceptsLegacySeparator", () => {
    const result = parseBatchTranslationResult("第一段\n\n --- \n\n第二段", 2);

    expect(result).toEqual(["第一段", "第二段"]);
  });

  it("test_parseBatchTranslationResult_acceptsUnmarkedSingleItem", () => {
    const result = parseBatchTranslationResult("只有一段翻译", 1);

    expect(result).toEqual(["只有一段翻译"]);
  });

  it("test_parseBatchTranslationResult_rejectsMergedBatchResult", () => {
    try {
      parseBatchTranslationResult("模型把两段合成了一段", 2);
      throw new Error("Expected parser to reject merged result");
    } catch (error) {
      expect(error).toBeInstanceOf(BatchTranslationResultMismatchError);
      expect(error).toHaveProperty(
        "message",
        "Batch translation result count mismatch: expected 2, got 1",
      );
    }
  });
});
