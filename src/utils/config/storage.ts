import type { Config } from "@/types/config/config";
import { storage } from "#imports";
import { CONFIG_STORAGE_KEY, DEFAULT_CONFIG } from "@/utils/constants/config";

/** Content Script 侧读取配置（只读，不修改） */
export async function getLocalConfig(): Promise<Config> {
  return (await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`)) ?? structuredClone(DEFAULT_CONFIG);
}
