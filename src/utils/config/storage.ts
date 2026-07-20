import type { Config } from "@/types/config/config";
import { storage } from "#imports";
import { CONFIG_STORAGE_KEY, DEFAULT_CONFIG } from "@/utils/constants/config";

/**
 * 递归合并默认值到已有配置中（仅填充缺失字段，不覆盖已有值）
 */
function mergeMissingFields(target: Record<string, unknown>, defaults: Record<string, unknown>): void {
  for (const key of Object.keys(defaults)) {
    const defaultVal = defaults[key];
    const targetVal = target[key];

    if (targetVal === undefined) {
      target[key] = structuredClone(defaultVal);
    } else if (
      typeof defaultVal === "object" && defaultVal !== null && !Array.isArray(defaultVal) &&
      typeof targetVal === "object" && targetVal !== null && !Array.isArray(targetVal)
    ) {
      mergeMissingFields(targetVal as Record<string, unknown>, defaultVal as Record<string, unknown>);
    }
  }
}

/**
 * Content Script 侧读取配置（只读，不修改）
 *
 * 递归合并 DEFAULT_CONFIG 到已有配置中（仅填充缺失字段，不覆盖已有值），
 * 防止旧版配置缺少新增字段（如 autoTranslate、autoPlay）导致 undefined。
 */
export async function getLocalConfig(): Promise<Config> {
  const stored = await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`);
  if (!stored) {
    return structuredClone(DEFAULT_CONFIG);
  }

  const merged = structuredClone(stored) as unknown as Record<string, unknown>;
  const defaults = DEFAULT_CONFIG as unknown as Record<string, unknown>;

  // 递归合并所有缺失字段（包括嵌套字段）
  mergeMissingFields(merged, defaults);

  // 回写补齐后的配置，避免下次读取重复合并
  void storage.setItem(`local:${CONFIG_STORAGE_KEY}`, merged as unknown as Config);

  return merged as unknown as Config;
}
