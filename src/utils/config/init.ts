import type { Config } from "@/types/config/config";
import type { ConfigMeta } from "@/types/config/meta";
import { storage } from "#imports";
import { configSchema } from "@/types/config/config";
import { CONFIG_SCHEMA_VERSION, CONFIG_STORAGE_KEY, DEFAULT_CONFIG } from "../constants/config";

/**
 * 将 DEFAULT_CONFIG 中的新字段递归合并到已存配置中。
 *
 * 仅添加 stored 中不存在的字段；已有字段保留用户值。
 * 这确保新增的配置字段（或修改后的默认值）能传播到已有安装。
 */
function deepMergeDefaults(stored: Record<string, unknown>, defaults: Record<string, unknown>): void {
  for (const key of Object.keys(defaults)) {
    const defaultValue = defaults[key];
    const storedValue = stored[key];

    if (storedValue === undefined) {
      stored[key] = structuredClone(defaultValue);
    } else if (
      typeof defaultValue === "object" &&
      defaultValue !== null &&
      !Array.isArray(defaultValue) &&
      typeof storedValue === "object" &&
      storedValue !== null &&
      !Array.isArray(storedValue)
    ) {
      deepMergeDefaults(storedValue as Record<string, unknown>, defaultValue as Record<string, unknown>);
    }
  }
}

/**
 * 初始化用户配置
 * - 首次安装写入默认配置
 * - 已有配置时校验 & 迁移 schema 版本
 * - schema 版本升级时回填新增字段
 * - 校验失败时回退到默认配置
 */
export async function initializeConfig(): Promise<Config> {
  const [storedConfig, configMeta] = await Promise.all([
    storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`),
    storage.getMeta<ConfigMeta>(`local:${CONFIG_STORAGE_KEY}`),
  ]);

  let config: Config;
  let currentVersion = configMeta?.schemaVersion ?? 0;
  let didChange = false;

  if (!storedConfig) {
    config = structuredClone(DEFAULT_CONFIG);
    currentVersion = CONFIG_SCHEMA_VERSION;
    didChange = true;
  } else {
    config = storedConfig;
    if (currentVersion === 0) currentVersion = 1;
  }

  // 按版本逐级迁移 + 回填新字段
  if (currentVersion < CONFIG_SCHEMA_VERSION) {
    didChange = true;
    while (currentVersion < CONFIG_SCHEMA_VERSION) {
      currentVersion += 1;
      // --- 未来逐版本迁移逻辑在此添加 ---
      // 示例（v1 → v2）:
      // if (currentVersion === 2) { ... }
    }
    // 每次版本升级都用 deepMerge 回填新增字段
    deepMergeDefaults(config as unknown as Record<string, unknown>, DEFAULT_CONFIG as unknown as Record<string, unknown>);
  }

  // 旧版本曾把 rate 当作"每分钟请求数"，切换为每秒令牌桶后需要避免过高速率。
  if (config.translate.requestQueueConfig.rate > 16) {
    config = {
      ...config,
      translate: {
        ...config.translate,
        page: {
          ...structuredClone(DEFAULT_CONFIG.translate.page),
          ...config.translate.page,
        },
        requestQueueConfig: {
          ...config.translate.requestQueueConfig,
          rate: DEFAULT_CONFIG.translate.requestQueueConfig.rate,
          capacity: Math.max(config.translate.requestQueueConfig.capacity, DEFAULT_CONFIG.translate.requestQueueConfig.capacity),
        },
      },
    };
    didChange = true;
  }

  // 校验
  if (!configSchema.safeParse(config).success) {
    config = structuredClone(DEFAULT_CONFIG);
    currentVersion = CONFIG_SCHEMA_VERSION;
    didChange = true;
  }

  if (didChange) {
    await storage.setItem<Config>(`local:${CONFIG_STORAGE_KEY}`, config);
    await storage.setMeta<ConfigMeta>(`local:${CONFIG_STORAGE_KEY}`, {
      schemaVersion: currentVersion,
      lastModifiedAt: Date.now(),
    });
  }

  return config;
}
