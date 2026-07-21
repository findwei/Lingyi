import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "@/utils/constants/config";
import {
  detectTextLanguage,
  getConfidentDetectedLanguageCode,
  normalizeLanguageCode,
  resolveEffectiveLangConfig,
  shouldSkipTextTranslation,
} from "./language-detection";

describe("language-detection", () => {
  it("test_normalizeLanguageCode_bcp47Codes_returnsProjectCodes", () => {
    expect(normalizeLanguageCode("en-US")).toBe("eng");
    expect(normalizeLanguageCode("zh_CN")).toBe("cmn");
    expect(normalizeLanguageCode("zh-Hans")).toBe("cmn");
    expect(normalizeLanguageCode("ja-JP")).toBe("jpn");
    expect(normalizeLanguageCode("und")).toBeNull();
  });

  it("test_detectTextLanguage_englishLongText_returnsEnglish", () => {
    const result = detectTextLanguage("This article explains how language detection works with a sufficiently long English sentence for reliable detection.", 20);

    expect(result.code).toBe("eng");
    expect(result.confidence).toBeGreaterThan(0.6);
  });

  it("test_detectTextLanguage_chineseLongText_returnsChinese", () => {
    const result = detectTextLanguage("这是一段足够长的中文内容，用来测试语言检测是否能够识别当前文本主要使用中文表达。", 20);

    expect(result.code).toBe("cmn");
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it("test_detectTextLanguage_shortText_returnsUnknown", () => {
    const result = detectTextLanguage("Hi", 20);

    expect(result.code).toBeNull();
    expect(result.confidence).toBe(0);
  });

  it("test_resolveEffectiveLangConfig_autoSourceWithDetection_usesDetectedSource", () => {
    const result = resolveEffectiveLangConfig(DEFAULT_CONFIG.language, {
      code: "eng",
      confidence: 0.85,
      source: "text",
    });

    expect(result).toEqual({ sourceCode: "eng", targetCode: "cmn" });
  });

  it("test_resolveEffectiveLangConfig_autoSourceWithoutDetection_keepsAuto", () => {
    const result = resolveEffectiveLangConfig(DEFAULT_CONFIG.language, null);

    expect(result).toEqual({ sourceCode: "auto", targetCode: "cmn" });
  });

  it("test_getConfidentDetectedLanguageCode_confidentResult_returnsCode", () => {
    expect(getConfidentDetectedLanguageCode({ code: "eng", confidence: 0.65, source: "text" })).toBe("eng");
  });

  it("test_getConfidentDetectedLanguageCode_lowConfidence_returnsNull", () => {
    expect(getConfidentDetectedLanguageCode({ code: "eng", confidence: 0.64, source: "text" })).toBeNull();
  });

  it("test_getConfidentDetectedLanguageCode_missingCode_returnsNull", () => {
    expect(getConfidentDetectedLanguageCode({ code: null, confidence: 0.9, source: "unknown" })).toBeNull();
  });

  it("test_shouldSkipTextTranslation_targetLanguageLongText_returnsTrue", () => {
    expect(shouldSkipTextTranslation("这是一段已经是中文的长文本，因此在目标语言为中文时不应该再次发送翻译请求。", "cmn", true)).toBe(true);
  });

  it("test_shouldSkipTextTranslation_shortText_returnsFalse", () => {
    expect(shouldSkipTextTranslation("中文", "cmn", true)).toBe(false);
  });
});
