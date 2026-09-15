import { describe, expect, it } from "vitest";
import type { LLMProviderConfig } from "@/types/config/provider";
import { isOpenRouterFreeModel } from "./openrouter";

function createProvider(overrides: Partial<LLMProviderConfig> = {}): LLMProviderConfig {
  return {
    id: "openrouter-test",
    name: "OpenRouter",
    enabled: true,
    provider: "openrouter",
    baseURL: "https://openrouter.ai/api/v1",
    model: { model: "openrouter/free", isCustomModel: false, customModel: null },
    ...overrides,
  } as LLMProviderConfig;
}

describe("openrouter", () => {
  it("test_openRouterAutoFreeRoute_isRecognized", () => {
    expect(isOpenRouterFreeModel(createProvider())).toBe(true);
  });

  it("test_openRouterFreeSuffix_isRecognized", () => {
    expect(isOpenRouterFreeModel(createProvider({
      model: { model: "custom/model", isCustomModel: true, customModel: "custom/model:free" },
    }))).toBe(true);
  });

  it("test_openRouterPaidModel_isNotRecognizedAsFree", () => {
    expect(isOpenRouterFreeModel(createProvider({
      model: { model: "openai/gpt-4o", isCustomModel: false, customModel: null },
    }))).toBe(false);
  });
});
