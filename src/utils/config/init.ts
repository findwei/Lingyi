import type { Config } from "@/types/config/config";
import type { ConfigMeta } from "@/types/config/meta";
import { storage } from "#imports";
import { configSchema } from "@/types/config/config";
import { CONFIG_SCHEMA_VERSION, CONFIG_STORAGE_KEY, DEFAULT_CONFIG } from "../constants/config";
import { migrateConfig } from "./migration";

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
  let didChange: boolean;

  if (!storedConfig) {
    config = migrateConfig(undefined);
    currentVersion = CONFIG_SCHEMA_VERSION;
    didChange = true;
  } else {
    try {
      config = migrateConfig(storedConfig);
      didChange = JSON.stringify(config) !== JSON.stringify(storedConfig);
      if (currentVersion === 0) currentVersion = 1;
    } catch {
      config = structuredClone(DEFAULT_CONFIG);
      currentVersion = CONFIG_SCHEMA_VERSION;
      didChange = true;
    }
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
