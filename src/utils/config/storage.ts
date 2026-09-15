import type { Config } from "@/types/config/config";
import { storage } from "#imports";
import { CONFIG_STORAGE_KEY, DEFAULT_CONFIG } from "@/utils/constants/config";
import { migrateConfig } from "./migration";

/**
 * Content Script 侧读取配置（只读，不修改）
 *
 * 迁移旧配置并补齐新增字段，防止已安装用户继续引用已移除的 Provider。
 */
export async function getLocalConfig(): Promise<Config> {
  const stored = await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`);
  let merged: Config;

  try {
    merged = migrateConfig(stored);
  } catch {
    merged = structuredClone(DEFAULT_CONFIG);
  }

  // 回写补齐后的配置，避免下次读取重复合并
  void storage.setItem(`local:${CONFIG_STORAGE_KEY}`, merged);

  return merged;
}
