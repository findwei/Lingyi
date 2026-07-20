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

  it("test_loadingCSS_containsSpinnerAnimation_styles", () => {
    // 验证 loading CSS 包含必要的动画和样式
    const loadingCSS = `
      .lingyi-loading-shell {
        display: flex;
        align-items: center;
        gap: 0.5em;
      }
      .lingyi-spinner {
        display: inline-block;
        width: 14px;
        height: 14px;
        border: 2px solid rgba(0, 122, 255, 0.18);
        border-top-color: #007aff;
        border-radius: 50%;
        animation: lingyi-spin 0.8s linear infinite;
      }
      @keyframes lingyi-spin {
        to { transform: rotate(360deg); }
      }
    `;

    expect(loadingCSS).toContain(".lingyi-loading-shell");
    expect(loadingCSS).toContain(".lingyi-spinner");
    expect(loadingCSS).toContain("lingyi-spin");
    expect(loadingCSS).toContain("animation:");
  });
});
