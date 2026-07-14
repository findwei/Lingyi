/**
 * Context Menu Background Script
 *
 * 注册右键菜单，处理翻译请求
 */
import { browser, type Browser } from "#imports";
import { sendMessage } from "@/utils/message";
import { logger } from "@/utils/logger";
import type { Config } from "@/types/config/config";
import { getLocalConfig } from "@/utils/config/storage";

let clickListenerRegistered = false;

/**
 * 初始化右键菜单
 */
export async function setupContextMenu(config?: Config) {
  const currentConfig = config ?? await getLocalConfig();

  await browser.contextMenus.removeAll();

  if (!currentConfig.contextMenu.enabled) {
    logger.info("[Context Menu] 右键菜单未启用");
    registerClickListener();
    return;
  }

  // 创建菜单项
  browser.contextMenus.create({
    id: "lingyi-translate-selection",
    title: "翻译选中内容",
    contexts: ["selection"],
  });

  browser.contextMenus.create({
    id: "lingyi-translate-page",
    title: "翻译整个页面",
    contexts: ["page"],
  });

  registerClickListener();

  logger.info("[Context Menu] 右键菜单已注册");
}

function registerClickListener() {
  if (clickListenerRegistered) return;
  clickListenerRegistered = true;

  // 监听点击事件
  browser.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!tab?.id) return;

    switch (info.menuItemId) {
      case "lingyi-translate-selection":
        await handleSelectionTranslation(info, tab);
        break;
      case "lingyi-translate-page":
        await handlePageTranslation(tab);
        break;
    }
  });
}

/**
 * 处理选中文本翻译
 */
async function handleSelectionTranslation(
  info: Browser.contextMenus.OnClickData,
  tab: Browser.tabs.Tab
) {
  const selectedText = info.selectionText;
  if (!selectedText) return;

  try {
    // 获取配置
    const config = await getLocalConfig();
    if (!config) {
      logger.error("[Context Menu] 未找到配置");
      return;
    }

    const providerConfig = config.providersConfig.find(p => p.id === config.translate.providerId);
    if (!providerConfig || !providerConfig.enabled) {
      logger.error("[Context Menu] 未找到活动的翻译 Provider");
      return;
    }

    // 调用翻译
    const result = await sendMessage("enqueueTranslateRequest", {
      text: selectedText,
      langConfig: {
        sourceCode: config.language.sourceCode,
        targetCode: config.language.targetCode,
      },
      providerConfig,
    });

    // 检查划选查译浮层是否启用，未启用则不发送 showTranslationResult
    if (!config.selectionToolbar.enabled) {
      logger.info("[Context Menu] 划选查译浮层已关闭，跳过显示翻译弹窗");
      return;
    }

    // 显示翻译结果（通过 content script 注入弹窗）
    await browser.tabs.sendMessage(tab.id!, {
      type: "showTranslationResult",
      data: {
        original: selectedText,
        translation: result,
      },
    });

    logger.info("[Context Menu] 选中文本翻译完成");
  } catch (error) {
    logger.error("[Context Menu] 翻译失败:", error);
  }
}

/**
 * 处理整页翻译
 */
async function handlePageTranslation(tab: Browser.tabs.Tab) {
  try {
    // 发送消息给 content script 执行页面翻译
    await browser.tabs.sendMessage(tab.id!, {
      type: "translatePage",
    });

    logger.info("[Context Menu] 页面翻译已触发");
  } catch (error) {
    logger.error("[Context Menu] 页面翻译失败:", error);
  }
}
