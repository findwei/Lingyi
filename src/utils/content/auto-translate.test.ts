import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "@/utils/constants/config";
import type { Config } from "@/types/config/config";
import { matchesPattern, shouldAutoTranslate } from "./auto-translate";

function createConfig(update: (config: Config) => Config): Config {
  return update(structuredClone(DEFAULT_CONFIG));
}

describe("auto-translate", () => {
  it("test_matchesPattern_invalidRegex_fallsBackToIncludes", () => {
    expect(matchesPattern("example.com/[", "https://example.com/article")).toBe(false);
    expect(matchesPattern("example.com", "https://example.com/article")).toBe(true);
  });

  it("test_shouldAutoTranslate_blacklistMatch_returnsFalse", () => {
    const config = createConfig(config => ({
      ...config,
      siteControl: { ...config.siteControl, mode: "blacklist", blacklistPatterns: ["example.com"] },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "eng")).toBe(false);
  });

  it("test_shouldAutoTranslate_whitelistMiss_returnsFalse", () => {
    const config = createConfig(config => ({
      ...config,
      siteControl: { ...config.siteControl, mode: "whitelist", whitelistPatterns: ["allowed.com"] },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "eng")).toBe(false);
  });

  it("test_shouldAutoTranslate_neverPatternMatch_returnsFalse", () => {
    const config = createConfig(config => ({
      ...config,
      translate: {
        ...config.translate,
        page: { ...config.translate.page, neverAutoTranslatePatterns: ["example.com"] },
      },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "eng")).toBe(false);
  });

  it("test_shouldAutoTranslate_targetLanguageSkipEnabled_returnsFalse", () => {
    const config = createConfig(config => ({
      ...config,
      language: { ...config.language, targetCode: "cmn" },
      translate: {
        ...config.translate,
        page: { ...config.translate.page, enableTargetLanguageSkip: true },
      },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "cmn")).toBe(false);
  });

  it("test_shouldAutoTranslate_targetLanguageSkipDisabled_returnsTrue", () => {
    const config = createConfig(config => ({
      ...config,
      language: { ...config.language, targetCode: "cmn" },
      translate: {
        ...config.translate,
        page: { ...config.translate.page, enableTargetLanguageSkip: false },
      },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "cmn")).toBe(true);
  });

  it("test_shouldAutoTranslate_skipLanguagesMatch_returnsFalse", () => {
    const config = createConfig(config => ({
      ...config,
      translate: {
        ...config.translate,
        page: { ...config.translate.page, skipLanguages: ["jpn"] },
      },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "jpn")).toBe(false);
  });

  it("test_shouldAutoTranslate_autoPatternsMatch_returnsTrue", () => {
    const config = createConfig(config => ({
      ...config,
      translate: {
        ...config.translate,
        page: { ...config.translate.page, autoTranslatePatterns: ["example.com"] },
      },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "eng")).toBe(true);
  });

  it("test_shouldAutoTranslate_autoLanguagesMatch_returnsTrue", () => {
    const config = createConfig(config => ({
      ...config,
      translate: {
        ...config.translate,
        page: { ...config.translate.page, autoTranslateLanguages: ["eng"] },
      },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "eng")).toBe(true);
  });

  it("test_shouldAutoTranslate_autoLanguagesMiss_returnsFalse", () => {
    const config = createConfig(config => ({
      ...config,
      translate: {
        ...config.translate,
        page: { ...config.translate.page, autoTranslateLanguages: ["jpn"] },
      },
    }));

    expect(shouldAutoTranslate(config, "https://example.com/article", "eng")).toBe(false);
  });
});
