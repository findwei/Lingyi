import { describe, expect, it } from "vitest";
import {
  countWords,
  createTextFingerprint,
  normalizeSourceText,
} from "./page-translation-renderer";

describe("page-translation-renderer", () => {
  it("test_normalizeSourceText_multilineWhitespace_returnsSingleLineText", () => {
    expect(normalizeSourceText("  Hello\n\tbeautiful   world.  ")).toBe("Hello beautiful world.");
  });

  it("test_countWords_emptyAndSpacedText_returnsExpectedCounts", () => {
    expect(countWords("   ")).toBe(0);
    expect(countWords("Hello beautiful world")).toBe(3);
  });

  it("test_createTextFingerprint_sameText_returnsStableHash", () => {
    expect(createTextFingerprint("Original paragraph remains untouched.")).toBe(createTextFingerprint("Original paragraph remains untouched."));
  });

  it("test_createTextFingerprint_differentText_returnsDifferentHash", () => {
    expect(createTextFingerprint("Original paragraph remains untouched.")).not.toBe(createTextFingerprint("Translated paragraph is separate."));
  });
});
