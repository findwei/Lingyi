import type { Config } from "@/types/config/config";

export const FEATURE_KEYS = [
  "translate",
  "selectionToolbar.translate",
  "inputTranslation",
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

/**
 * 每个 feature 对应配置中的 providerId 路径
 */
export const FEATURE_PROVIDER_DEFS: Record<FeatureKey, {
  configPath: string[];
  getProviderId: (config: Config) => string;
}> = {
  translate: {
    configPath: ["translate", "providerId"],
    getProviderId: (c) => c.translate.providerId,
  },
  "selectionToolbar.translate": {
    configPath: ["selectionToolbar", "features", "translate", "providerId"],
    getProviderId: (c) => c.selectionToolbar.features.translate.providerId,
  },
  inputTranslation: {
    configPath: ["inputTranslation", "providerId"],
    getProviderId: (c) => c.inputTranslation.providerId,
  },
};

export function getFeatureLabelI18nKey(key: FeatureKey): string {
  const map: Record<FeatureKey, string> = {
    translate: "options.general.featureProviders.translate",
    "selectionToolbar.translate": "options.general.featureProviders.selectionTranslate",
    inputTranslation: "options.general.featureProviders.inputTranslation",
  };
  return map[key];
}
