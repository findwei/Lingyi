import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "@/utils/constants/config";
import { migrateConfig } from "./migration";

describe("config migration", () => {
  it("test_migrateConfig_newInstall_usesOpenRouterAsDefaultProvider", () => {
    const migrated = migrateConfig(undefined);

    expect(migrated.translate.providerId).toBe("openrouter-default");
    expect(migrated.selectionToolbar.features.translate.providerId).toBe("openrouter-default");
    expect(migrated.inputTranslation.providerId).toBe("openrouter-default");
    expect(migrated.providersConfig).toContainEqual(expect.objectContaining({
      id: "openrouter-default",
      provider: "openrouter",
      baseURL: "https://openrouter.ai/api/v1",
      model: expect.objectContaining({ model: "openrouter/free" }),
    }));
    expect(migrated.providersConfig.find((provider) => provider.id === "openrouter-default")).not.toHaveProperty("apiKey");
  });

  it("test_migrateConfig_legacyProviderIsReferenced_removesLegacyAndRedirectsFeatures", () => {
    const legacyConfig = structuredClone(DEFAULT_CONFIG) as any;
    legacyConfig.providersConfig = [
      {
        id: "legacy-bing",
        name: "Microsoft Translator",
        enabled: true,
        provider: "microsoft-translate",
      },
      {
        id: "legacy-google",
        name: "Google Translate",
        enabled: true,
        provider: "google-translate",
        apiKey: "legacy-public-key",
      },
      {
        id: "custom-openai",
        name: "My OpenAI",
        enabled: true,
        provider: "openai",
        apiKey: "user-key",
        model: { model: "gpt-4o-mini", isCustomModel: false, customModel: null },
      },
    ];
    legacyConfig.translate.providerId = "legacy-bing";
    legacyConfig.selectionToolbar.features.translate.providerId = "legacy-bing";
    legacyConfig.inputTranslation.providerId = "legacy-bing";

    const migrated = migrateConfig(legacyConfig);

    expect(migrated.providersConfig.every((provider) =>
      !["microsoft-translate", "google-translate"].includes(provider.provider as string),
    )).toBe(true);
    expect(JSON.stringify(migrated)).not.toContain("legacy-public-key");
    expect(migrated.translate.providerId).toBe("openrouter-default");
    expect(migrated.selectionToolbar.features.translate.providerId).toBe("openrouter-default");
    expect(migrated.inputTranslation.providerId).toBe("openrouter-default");
    expect(migrated.providersConfig).toContainEqual(expect.objectContaining({
      id: "custom-openai",
      apiKey: "user-key",
    }));
  });

  it("test_migrateConfig_existingOpenRouter_preservesKeyModelAndSelection", () => {
    const existingOpenRouter = {
      id: "my-openrouter",
      name: "个人 OpenRouter",
      enabled: true,
      provider: "openrouter",
      apiKey: "sk-or-v1-user",
      baseURL: "https://openrouter.ai/api/v1",
      model: { model: "qwen/qwen3-32b:free", isCustomModel: false, customModel: null },
    };
    const config = structuredClone(DEFAULT_CONFIG) as any;
    config.providersConfig = [existingOpenRouter];
    config.translate.providerId = existingOpenRouter.id;
    config.selectionToolbar.features.translate.providerId = existingOpenRouter.id;
    config.inputTranslation.providerId = existingOpenRouter.id;

    const migrated = migrateConfig(config);
    const migratedAgain = migrateConfig(migrated);

    expect(migrated.providersConfig).toHaveLength(1);
    expect(migrated.providersConfig[0]).toEqual(existingOpenRouter);
    expect(migrated.translate.providerId).toBe(existingOpenRouter.id);
    expect(migratedAgain).toEqual(migrated);
  });
});
