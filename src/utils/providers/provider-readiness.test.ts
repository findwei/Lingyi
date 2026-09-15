import { describe, expect, it } from "vitest";
import { assertProviderConfigured, isOpenRouterSetupRequired } from "./provider-readiness";

describe("provider readiness", () => {
  it("test_assertProviderConfigured_openRouterWithoutKey_throwsSetupGuidance", () => {
    expect(() => assertProviderConfigured({
      provider: "openrouter",
      id: "openrouter-default",
      name: "OpenRouter",
      enabled: true,
      baseURL: "https://openrouter.ai/api/v1",
      model: { model: "openrouter/free", isCustomModel: false, customModel: null },
    })).toThrow(/OpenRouter API Key/);
  });

  it("test_assertProviderConfigured_openRouterWithKey_doesNotThrow", () => {
    expect(() => assertProviderConfigured({
      provider: "openrouter",
      id: "openrouter-default",
      name: "OpenRouter",
      enabled: true,
      apiKey: "sk-or-v1-user",
      baseURL: "https://openrouter.ai/api/v1",
      model: { model: "openrouter/free", isCustomModel: false, customModel: null },
    })).not.toThrow();
  });

  it("test_assertProviderConfigured_otherProviderWithoutKey_doesNotChangeExistingBehavior", () => {
    expect(() => assertProviderConfigured({
      provider: "openai",
      id: "openai-default",
      name: "OpenAI",
      enabled: true,
      model: { model: "gpt-4o-mini", isCustomModel: false, customModel: null },
    })).not.toThrow();
  });

  it("test_isOpenRouterSetupRequired_missingKey_returnsTrue", () => {
    expect(isOpenRouterSetupRequired({ provider: "openrouter" })).toBe(true);
    expect(isOpenRouterSetupRequired({ provider: "openrouter", apiKey: "  " })).toBe(true);
  });

  it("test_isOpenRouterSetupRequired_configuredOrOtherProvider_returnsFalse", () => {
    expect(isOpenRouterSetupRequired({ provider: "openrouter", apiKey: "sk-or-v1-user" })).toBe(false);
    expect(isOpenRouterSetupRequired({ provider: "google" })).toBe(false);
    expect(isOpenRouterSetupRequired(undefined)).toBe(false);
  });
});
