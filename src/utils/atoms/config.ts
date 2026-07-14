import type { Config } from "@/types/config/config";
import { atom } from "jotai";
import { storage } from "#imports";
import { DEFAULT_CONFIG, CONFIG_STORAGE_KEY } from "@/utils/constants/config";

/** 顶层配置 atom — 以 structuredClone(DEFAULT_CONFIG) 为初始值 */
export const configAtom = atom<Config>(structuredClone(DEFAULT_CONFIG));

/** 从 storage.local 加载配置 */
export async function loadConfig(): Promise<Config> {
  try {
    const stored = await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`);
    return stored ?? structuredClone(DEFAULT_CONFIG);
  } catch {
    return structuredClone(DEFAULT_CONFIG);
  }
}

type ConfigUpdate = (current: Config) => Config;

/** 写入配置到 storage.local — 写入前读取最新 storage，避免多个页面互相覆盖旧配置。 */
export const writeConfigAtom = atom(
  null,
  async (get, set, update?: ConfigUpdate) => {
    const stored = await storage.getItem<Config>(`local:${CONFIG_STORAGE_KEY}`);
    const current = stored ?? get(configAtom);
    const next = update ? update(current) : current;
    set(configAtom, next);
    await storage.setItem<Config>(`local:${CONFIG_STORAGE_KEY}`, next);
  },
);

/** 分字段 atom 映射 — 方便组件只订阅某个配置字段 */
export const configFieldsAtomMap = {
  language: atom(
    get => get(configAtom).language,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, language: typeof update === "function" ? update(config.language) : update }));
    },
  ),
  providersConfig: atom(
    get => get(configAtom).providersConfig,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, providersConfig: typeof update === "function" ? update(config.providersConfig) : update }));
    },
  ),
  translate: atom(
    get => get(configAtom).translate,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, translate: typeof update === "function" ? update(config.translate) : update }));
    },
  ),
  languageDetection: atom(
    get => get(configAtom).languageDetection,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, languageDetection: typeof update === "function" ? update(config.languageDetection) : update }));
    },
  ),
  floatingButton: atom(
    get => get(configAtom).floatingButton,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, floatingButton: typeof update === "function" ? update(config.floatingButton) : update }));
    },
  ),
  selectionToolbar: atom(
    get => get(configAtom).selectionToolbar,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, selectionToolbar: typeof update === "function" ? update(config.selectionToolbar) : update }));
    },
  ),
  inputTranslation: atom(
    get => get(configAtom).inputTranslation,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, inputTranslation: typeof update === "function" ? update(config.inputTranslation) : update }));
    },
  ),
  contextMenu: atom(
    get => get(configAtom).contextMenu,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, contextMenu: typeof update === "function" ? update(config.contextMenu) : update }));
    },
  ),
  siteControl: atom(
    get => get(configAtom).siteControl,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, siteControl: typeof update === "function" ? update(config.siteControl) : update }));
    },
  ),
  sideContent: atom(
    get => get(configAtom).sideContent,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, sideContent: typeof update === "function" ? update(config.sideContent) : update }));
    },
  ),
  betaExperience: atom(
    get => get(configAtom).betaExperience,
    (_get, set, update) => {
      void set(writeConfigAtom, (config) => ({ ...config, betaExperience: typeof update === "function" ? update(config.betaExperience) : update }));
    },
  ),
};
