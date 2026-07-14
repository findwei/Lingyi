import { browser, defineBackground } from "#imports";
import { logger } from "@/utils/logger";
import { initializeTranslationQueues, enqueueTranslateRequest, updateTranslationQueuesFromConfig } from "./translation-queues";
import { onMessage } from "@/utils/message";
import { setupContextMenu } from "./context-menu";
import { initializeConfig } from "@/utils/config/init";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";
import { clearTabLanguageDetection, getTabLanguageDetection, setTabLanguageDetection } from "./language-detection-cache";
import type { Config } from "@/types/config/config";

/**
 * Background Service Worker — 灵译 主入口
 *
 * 职责：
 * 1. 配置初始化和迁移
 * 2. 翻译队列和缓存管理
 * 3. 消息通信处理
 * 4. 右键菜单注册
 * 5. 安装/更新事件处理
 */
export default defineBackground({
  type: "module",
  main() {
    void startBackground();
  },
});

/** 后台异步初始化 — WXT 要求 main 保持同步 */
async function startBackground() {
  try {
    logger.info("[Background] 灵译 Background Service Worker 启动");

    // 安装/更新事件
    browser.runtime.onInstalled.addListener(async (details) => {
      if (details.reason === "install") {
        logger.info("[Background] 插件首次安装");
        browser.tabs.create({ url: browser.runtime.getURL("/options.html") });
      } else if (details.reason === "update") {
        logger.info("[Background] 插件已更新");
      }
    });

    // 初始化配置，确保首次安装或清空 storage 后也有默认配置
    const config = await initializeConfig();

    // 初始化翻译队列
    await initializeTranslationQueues(config);

    // 注册消息处理器
    registerMessageHandlers();

    // 注册右键菜单
    await setupContextMenu();

    registerConfigChangeHandler();
    registerTabLanguageCacheCleanup();

    logger.info("[Background] Background 初始化完成");
  } catch (error) {
    logger.error("[Background] Background 初始化失败:", error);
  }
}

function registerConfigChangeHandler() {
  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const change = changes[CONFIG_STORAGE_KEY];
    if (!change?.newValue) return;

    const config = change.newValue as Config;
    updateTranslationQueuesFromConfig(config);
    void setupContextMenu(config);
  });
}

function registerTabLanguageCacheCleanup() {
  browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === "loading" || changeInfo.url) {
      clearTabLanguageDetection(tabId);
    }
  });

  browser.tabs.onRemoved.addListener((tabId) => {
    clearTabLanguageDetection(tabId);
  });
}

function getOptionsUrl(section: string) {
  const routeBySection: Record<string, string> = {
    general: "/",
    "provider-studio": "/provider-studio",
    "model-hub": "/provider-studio",
    "api-providers": "/provider-studio",
    reading: "/reading",
    "reading-translation": "/reading",
    translation: "/reading",
    "floating-dock": "/floating-dock",
    "floating-button": "/floating-dock",
    "quick-select": "/quick-select",
    "lookup-panel": "/quick-select",
    "selection-toolbar": "/quick-select",
    "context-menu": "/context-menu",
    "writing-assist": "/writing-assist",
    "input-translation": "/writing-assist",
    config: "/config",
  };
  const route = routeBySection[section] ?? "/";
  return browser.runtime.getURL(`/options.html#${route}`);
}

/**
 * 注册消息处理器
 */
function registerMessageHandlers() {
  // 打开网页
  onMessage("openPage", async (message) => {
    const { url, active } = message.data;
    logger.info("[Background] 打开页面:", url);
    await browser.tabs.create({ url, active: active ?? true });
  });

  // 打开设置页
  onMessage("openOptionsPage", async (message) => {
    const { section } = message.data ?? {};
    logger.info("[Background] 打开设置页:", section ?? "default");

    if (!section) {
      await browser.runtime.openOptionsPage();
      return;
    }

    await browser.tabs.create({ url: getOptionsUrl(section), active: true });
  });

  // 加入翻译请求队列
  onMessage("enqueueTranslateRequest", async (message) => {
    try {
      const result = await enqueueTranslateRequest(message.data);
      return result;
    } catch (error) {
      logger.error("[Background] 翻译请求失败:", error);
      throw error;
    }
  });

  // 缓存当前 tab 的页面语言检测结果
  onMessage("setTabLanguageDetection", async (message) => {
    const tabId = message.sender.tab?.id;
    if (tabId === undefined) return;

    setTabLanguageDetection(tabId, message.data.url, message.data.result);
  });

  // 读取当前 tab 的页面语言检测结果
  onMessage("getTabLanguageDetection", async (message) => {
    const tabId = message.sender.tab?.id;
    if (tabId === undefined) return null;

    return getTabLanguageDetection(tabId, message.data?.url);
  });

  // 清除所有缓存
  onMessage("clearAllTranslationRelatedCache", async () => {
    logger.info("[Background] 清除所有缓存");
    const { clearAllCache } = await import("@/utils/db/dexie/db");
    await clearAllCache();
  });

  logger.info("[Background] 消息处理器已注册");
}
