import { configSchema, type Config } from "@/types/config/config";
import { DEFAULT_CONFIG, DEFAULT_OPENROUTER_PROVIDER } from "@/utils/constants/config";

const REMOVED_PROVIDER_TYPES = new Set(["google-translate", "microsoft-translate"]);

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeMissingFields(target: JsonRecord, defaults: JsonRecord): void {
  for (const [key, defaultValue] of Object.entries(defaults)) {
    const targetValue = target[key];

    if (targetValue === undefined) {
      target[key] = structuredClone(defaultValue);
      continue;
    }

    if (isRecord(targetValue) && isRecord(defaultValue)) {
      mergeMissingFields(targetValue, defaultValue);
    }
  }
}

function getProviderType(provider: unknown): string | undefined {
  return isRecord(provider) && typeof provider.provider === "string" ? provider.provider : undefined;
}

function getProviderId(provider: unknown): string | undefined {
  return isRecord(provider) && typeof provider.id === "string" ? provider.id : undefined;
}

function ensureUniqueProviderName(providers: JsonRecord[], provider: JsonRecord): void {
  const names = new Set(providers.map((item) => typeof item.name === "string" ? item.name : ""));
  if (!names.has(provider.name as string)) return;

  provider.name = "OpenRouter（免费模型）";
  let suffix = 2;
  while (names.has(provider.name as string)) {
    provider.name = `OpenRouter（免费模型 ${suffix}）`;
    suffix += 1;
  }
}

function resolveFallbackProvider(providers: JsonRecord[]): JsonRecord {
  const existing = providers.find((provider) => getProviderType(provider) === "openrouter");
  if (existing) return existing;

  const fallback = structuredClone(DEFAULT_OPENROUTER_PROVIDER) as unknown as JsonRecord;
  const ids = new Set(providers.map(getProviderId));
  let suffix = 2;
  while (ids.has(fallback.id as string)) {
    fallback.id = `openrouter-default-${suffix}`;
    suffix += 1;
  }
  ensureUniqueProviderName(providers, fallback);
  providers.push(fallback);
  return fallback;
}

function rewriteProviderReference(
  parent: JsonRecord,
  key: string,
  validIds: Set<string>,
  removedIds: Set<string>,
  fallbackId: string,
): void {
  const value = parent[key];
  if (typeof value !== "string" || removedIds.has(value) || !validIds.has(value)) {
    parent[key] = fallbackId;
  }
}

/**
 * 规范化配置并迁移已移除的网页翻译 Provider。
 *
 * 迁移在 Schema 校验之前执行，避免旧配置中的 provider discriminator 阻断启动。
 */
export function migrateConfig(input: unknown): Config {
  const config = structuredClone(isRecord(input) ? input : {}) as JsonRecord;
  mergeMissingFields(config, DEFAULT_CONFIG as unknown as JsonRecord);

  const rawProviders = Array.isArray(config.providersConfig) ? config.providersConfig : [];
  const providers = rawProviders.filter(isRecord);
  const removedIds = new Set(
    providers
      .filter((provider) => REMOVED_PROVIDER_TYPES.has(getProviderType(provider) ?? ""))
      .map(getProviderId)
      .filter((id): id is string => Boolean(id)),
  );
  const retainedProviders = providers.filter(
    (provider) => !REMOVED_PROVIDER_TYPES.has(getProviderType(provider) ?? ""),
  );
  const fallbackProvider = resolveFallbackProvider(retainedProviders);
  const validIds = new Set(
    retainedProviders
      .map(getProviderId)
      .filter((id): id is string => Boolean(id)),
  );
  const fallbackId = getProviderId(fallbackProvider);

  if (!fallbackId) {
    throw new Error("OpenRouter fallback provider is missing an id");
  }

  config.providersConfig = retainedProviders;

  const translate = isRecord(config.translate) ? config.translate : {};
  rewriteProviderReference(translate, "providerId", validIds, removedIds, fallbackId);
  config.translate = translate;

  const selectionToolbar = isRecord(config.selectionToolbar) ? config.selectionToolbar : {};
  const features = isRecord(selectionToolbar.features) ? selectionToolbar.features : {};
  const selectionTranslate = isRecord(features.translate) ? features.translate : {};
  rewriteProviderReference(selectionTranslate, "providerId", validIds, removedIds, fallbackId);
  features.translate = selectionTranslate;
  selectionToolbar.features = features;
  config.selectionToolbar = selectionToolbar;

  const inputTranslation = isRecord(config.inputTranslation) ? config.inputTranslation : {};
  rewriteProviderReference(inputTranslation, "providerId", validIds, removedIds, fallbackId);
  config.inputTranslation = inputTranslation;

  const languageDetection = isRecord(config.languageDetection) ? config.languageDetection : {};
  if (languageDetection.providerId !== undefined) {
    rewriteProviderReference(languageDetection, "providerId", validIds, removedIds, fallbackId);
  }
  config.languageDetection = languageDetection;

  return configSchema.parse(config);
}
