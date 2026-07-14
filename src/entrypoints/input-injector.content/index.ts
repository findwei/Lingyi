/**
 * Writing Assist Content Script — 灵译写作辅助
 *
 * 监听输入框文本，连续空格触发即时翻译与改写。
 */
import { browser, defineContentScript } from "#imports";
import { sendMessage } from "@/utils/message";
import { logger } from "@/utils/logger";
import type { Config } from "@/types/config/config";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";
import { getLocalConfig } from "@/utils/config/storage";

let currentConfig: Config | null = null;
let inputTranslationListenersRegistered = false;
let spaceCount = 0;

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  main() {
    logger.info("[WritingAssist] 内容脚本已加载");

    // 监听配置变化
    browser.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") return;
      const newConfig = changes[CONFIG_STORAGE_KEY]?.newValue as Config | undefined;
      if (newConfig) {
        currentConfig = newConfig;
      }
    });

    // 初始化
    void getLocalConfig().then((config) => {
      currentConfig = config;
      setupInputTranslationListeners();
    });
  },
});

function setupInputTranslationListeners() {
  if (inputTranslationListenersRegistered) return;
  inputTranslationListenersRegistered = true;

  document.addEventListener("input", (event) => {
    void handleInput(event);
  }, true);
}

async function handleInput(e: Event) {
  const config = currentConfig;
  if (!config?.inputTranslation.enabled) return;

  const target = e.target;
  if (!isTranslatableInput(target)) return;

  const value = getInputValue(target);

  // 检测连续空格
  if (!value.endsWith("   ")) {
    spaceCount = 0;
    return;
  }

  spaceCount++;
  if (spaceCount < 3) return;

  const originalText = value.replace(/\s+$/, "").trim();
  spaceCount = 0;
  if (!originalText) return;

  try {
    const providerConfig = config.providersConfig.find(p => p.id === config.inputTranslation.providerId);
    if (!providerConfig || !providerConfig.enabled) {
      throw new Error("未找到写作辅助 Provider");
    }

    const result = await sendMessage("enqueueTranslateRequest", {
      text: originalText,
      langConfig: {
        sourceCode: resolveInputLanguage(config, config.inputTranslation.fromLang),
        targetCode: resolveInputLanguage(config, config.inputTranslation.toLang),
      },
      providerConfig,
    });

    setInputValue(target, result);
    logger.info("[WritingAssist] 翻译完成:", result);
  } catch (error) {
    logger.error("[WritingAssist] 翻译失败:", error);
  }
}

function isTranslatableInput(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement | HTMLElement {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) {
    return ["", "text", "search"].includes(target.type);
  }
  return target.isContentEditable;
}

function getInputValue(target: HTMLInputElement | HTMLTextAreaElement | HTMLElement): string {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return target.value;
  }
  return target.textContent ?? "";
}

function setInputValue(target: HTMLInputElement | HTMLTextAreaElement | HTMLElement, value: string): void {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    target.value = value;
    target.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  target.textContent = value;
  target.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: value }));
}

function resolveInputLanguage(config: Config, value: Config["inputTranslation"]["fromLang"]): string {
  if (value === "sourceCode") return config.language.sourceCode;
  if (value === "targetCode") return config.language.targetCode;
  return value;
}
