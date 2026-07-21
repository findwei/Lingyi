/**
 * Lingyi Reading Runtime — 阅读页双语译文挂载运行时
 *
 * 职责：
 * 1. 检测页面语言
 * 2. 提取可翻译阅读片段
 * 3. 调用 Background 翻译
 * 4. 在 DOM 中挂载 Lingyi 译文批注（使用 Shadow DOM 隔离译文样式）
 */
import { browser, defineContentScript } from "#imports";
import { sendMessage } from "@/utils/message";
import { logger } from "@/utils/logger";
import type { Config } from "@/types/config/config";
import type { TranslateProviderConfig } from "@/types/config/provider";
import type { TranslationNodeStyleConfig } from "@/types/config/translate";
import { getLocalConfig } from "@/utils/config/storage";
import { Sha256Hex } from "@/utils/hash";
import { shouldAutoTranslate } from "@/utils/content/auto-translate";
import { detectPageLanguage, resolveEffectiveLangConfig, shouldSkipTextTranslation } from "@/utils/content/language-detection";
import type { LanguageDetectionResult } from "@/utils/content/language-detection";
import {
  clearLingyiAnnotations,
  collectReadingSegments,
  containsDenseScriptText,
  countTranslationCharacters,
  countWords,
  mountBilingualLoadingPlaceholder,
  updateLoadingPlaceholder,
  type ReadingSegment,
} from "@/utils/content/page-translation-renderer";

/**
 * 翻译节点样式预设 → CSS 属性映射
 *
 * 每个预设提供 light/dark 两套样式，分别用于浅色/深色主题。
 * "default" 预设保持现有行为（无额外样式）。
 */
const NODE_STYLE_PRESETS: Record<string, { light: string; dark: string }> = {
  default: {
    light: "",
    dark: "",
  },
  underline: {
    light: "text-decoration: underline; text-underline-offset: 2px;",
    dark: "text-decoration: underline; text-underline-offset: 2px;",
  },
  dashed: {
    light: "border-bottom: 1px dashed #999; padding-bottom: 1px;",
    dark: "border-bottom: 1px dashed #777; padding-bottom: 1px;",
  },
  faded: {
    light: "opacity: 0.6;",
    dark: "opacity: 0.6;",
  },
  bordered: {
    light: "border: 1px solid #ccc; border-radius: 3px; padding: 1px 4px;",
    dark: "border: 1px solid #555; border-radius: 3px; padding: 1px 4px;",
  },
  highlight: {
    light: "background: #fff9c4; padding: 1px 3px; border-radius: 2px;",
    dark: "background: #5a4a00; padding: 1px 3px; border-radius: 2px;",
  },
};

/**
 * 根据翻译节点样式配置生成 Shadow DOM 中 .lingyi-translation 的 CSS。
 *
 * isCustom + customCSS 优先级最高，其次按 preset 查找预设。
 */
function getTranslationNodeCSS(styleConfig: TranslationNodeStyleConfig): string {
  if (styleConfig.isCustom && styleConfig.customCSS) {
    return styleConfig.customCSS;
  }
  const preset = NODE_STYLE_PRESETS[styleConfig.preset] ?? NODE_STYLE_PRESETS.default;
  return preset.light;
}

/** 生成完整的 Shadow DOM 样式字符串 — 双语对照翻译节点 */
function buildShadowStyles(styleConfig: TranslationNodeStyleConfig): string {
  const preset = NODE_STYLE_PRESETS[styleConfig.preset] ?? NODE_STYLE_PRESETS.default;
  const customCSS = styleConfig.isCustom && styleConfig.customCSS ? styleConfig.customCSS : "";

  // 基础样式 + preset light + customCSS
  const translationLight = [preset.light, customCSS].filter(Boolean).join(" ");
  const translationDark = [preset.dark, customCSS].filter(Boolean).join(" ");

  return `
    :host {
      color: inherit;
      font: inherit;
      line-height: inherit;
      letter-spacing: inherit;
      text-align: inherit;
      direction: inherit;
      --lingyi-accent: #007aff;
      --lingyi-accent-dim: rgba(0, 122, 255, 0.18);
      --lingyi-bg: rgba(0, 122, 255, 0.032);
      --lingyi-text: inherit;
    }
    :host([data-lingyi-display="block"]) {
      display: block;
    }
    :host([data-lingyi-display="block"]) .lingyi-translation-shell {
      display: block;
      margin: 0.28em 0 0.58em;
    }
    .lingyi-translation-shell {
      padding: 0;
      font-size: 0.92em;
      font: inherit;
      line-height: 1.58;
      overflow-wrap: anywhere;
      word-break: normal;
      user-select: text;
      text-decoration-skip-ink: auto;
    }
    .lingyi-translation {
      color: var(--lingyi-accent);
      font: inherit;
      font-style: normal;
      font-weight: 500;
      ${translationLight}
    }
    @media (prefers-color-scheme: dark) {
      :host {
        --lingyi-accent: #5eacff;
        --lingyi-accent-dim: rgba(94, 172, 255, 0.2);
        --lingyi-bg: rgba(94, 172, 255, 0.044);
      }
      .lingyi-translation {
        ${translationDark}
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .lingyi-translation-shell { transition: none; }
    }
  `;
}

function applyTranslationNodeStyle(styleConfig: TranslationNodeStyleConfig): void {
  document.querySelectorAll<HTMLElement>("[data-lingyi-translation]").forEach(wrapper => {
    wrapper.style.cssText = getTranslationNodeCSS(styleConfig);
  });

  document.querySelectorAll<HTMLElement>("[data-lingyi-translation-host='true'], .lingyi-translation-host").forEach(host => {
    const style = host.shadowRoot?.querySelector("style");
    if (style) {
      style.textContent = buildShadowStyles(styleConfig);
    }
  });
}

function registerConfigWatcher(): void {
  let previousEnabled: boolean | undefined;
  let previousAutoTranslate: boolean | undefined;

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const configChange = changes.config;
    if (!configChange?.newValue) return;

    const nextConfig = configChange.newValue as Config;
    applyTranslationNodeStyle(nextConfig.translate.translationNodeStyle);

    // 响应翻译启用/禁用切换
    const nextEnabled = nextConfig.translate.enabled && nextConfig.translate.page.autoTranslate;
    const wasEnabled = previousEnabled && previousAutoTranslate;
    previousEnabled = nextConfig.translate.enabled;
    previousAutoTranslate = nextConfig.translate.page.autoTranslate;

    if (nextEnabled && !wasEnabled) {
      // 用户开启了翻译 → 重新翻译当前页面
      logger.info("[ReadingRuntime] 翻译已启用，重新翻译当前页面");
      void runManualPageTranslation().catch((error) => {
        logger.error("[ReadingRuntime] 配置变更后翻译失败:", error);
      });
    } else if (!nextEnabled && wasEnabled) {
      // 用户关闭了翻译 → 恢复页面
      logger.info("[ReadingRuntime] 翻译已禁用，恢复页面原文");
      restorePage();
      window.dispatchEvent(new CustomEvent("lingyi:restoreComplete"));
    }
  });
}

export default defineContentScript({
  matches: ["<all_urls>"],
  cssInjectionMode: "manual",
  runAt: "document_idle",

  async main() {
    logger.info("[ReadingRuntime] Content Script 已加载");

    if (document.readyState === "loading") {
      await new Promise(resolve => document.addEventListener("DOMContentLoaded", resolve));
    }

    registerPageTranslationHandler();
    registerConfigWatcher();

    const config = await getLocalConfig();

    // 检查是否启用自动翻译
    if (!config.translate.enabled || !config.translate.page.autoTranslate) {
      if (!config.translate.page.autoTranslate) {
        logger.info("[ReadingRuntime] 自动翻译未启用，等待手动触发");
      }
      return;
    }

    const detectedLanguage = await getPageLanguageDetection();
    const pageLang = detectedLanguage.code;

    const currentUrl = window.location.href;
    const shouldTranslate = shouldAutoTranslate(config, currentUrl, pageLang);
    if (!shouldTranslate) {
      logger.info("[ReadingRuntime] 当前页面不需要自动翻译");
      return;
    }

    logger.info("[ReadingRuntime] 自动翻译开始");
    await translatePage(config, detectedLanguage);
    logger.info("[ReadingRuntime] 自动翻译完成");
    window.dispatchEvent(new CustomEvent("lingyi:translationComplete"));
  },
});

let pageTranslationHandlerRegistered = false;

/** 替换模式原文存储 — 用于恢复翻译时还原原始文本 */
const originalTextMap = new WeakMap<Element, string>();

function registerPageTranslationHandler() {
  if (pageTranslationHandlerRegistered) return;
  pageTranslationHandlerRegistered = true;

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (isTranslatePageMessage(message)) {
      void runManualPageTranslation()
        .then(() => sendResponse({ ok: true }))
        .catch((error) => {
          logger.error("[ReadingRuntime] 手动页面翻译失败:", error);
          sendResponse({ ok: false, error: (error as Error).message });
        });

      return true;
    }

    if (isDetectPageLanguageMessage(message)) {
      void getPageLanguageDetection()
        .then((result) => sendResponse({ ok: true, result }))
        .catch((error) => {
          logger.error("[ReadingRuntime] 页面语言检测失败:", error);
          sendResponse({ ok: false, error: (error as Error).message });
        });

      return true;
    }

    return false;
  });

  window.addEventListener("lingyi:translatePage", () => {
    void runManualPageTranslation().catch((error) => {
      logger.error("[ReadingRuntime] 悬浮操作坞页面翻译失败:", error);
    });
  });

  window.addEventListener("lingyi:restorePage", () => {
    restorePage();
    window.dispatchEvent(new CustomEvent("lingyi:restoreComplete"));
  });
}

async function runManualPageTranslation() {
  const config = await getLocalConfig();
  const detectedLanguage = await getPageLanguageDetection();
  await translatePage(config, detectedLanguage);
  window.dispatchEvent(new CustomEvent("lingyi:translationComplete"));
}

/**
 * 恢复页面原文 — 移除所有翻译结果
 *
 * 双语模式：从 Shadow DOM .lingyi-original 提取原文替换回 DOM
 * 替换模式：从 originalTextMap 查找原文还原
 */
function restorePage(): void {
  // 1. 新双语模式：只移除 Lingyi 自己插入的译文节点，不重建宿主页面原文。
  clearLingyiAnnotations(document);

  // 2. 兼容旧双语模式：历史版本会用 Shadow DOM host 替换原 Text 节点。
  document.querySelectorAll<HTMLElement>(".lingyi-translation-host:not([data-lingyi-translation-host='true'])").forEach(host => {
    const original = host.shadowRoot?.querySelector(".lingyi-original");
    if (original?.textContent !== undefined) {
      const textNode = document.createTextNode(original.textContent);
      host.parentNode?.replaceChild(textNode, host);
    }
  });

  // 3. 恢复替换模式节点：从译文 wrapper 的 data 属性还原原文。
  document.querySelectorAll("[data-lingyi-translation]").forEach(wrapper => {
    const parent = wrapper.parentElement;
    if (!parent) return;
    const originalText = wrapper.getAttribute("data-lingyi-original") ?? wrapper.textContent ?? "";
    const textNode = document.createTextNode(originalText);
    parent.replaceChild(textNode, wrapper);
  });

  document.querySelectorAll("[data-lingyi-translated]").forEach(el => {
    originalTextMap.delete(el);
    el.removeAttribute("data-lingyi-translated");
  });

  logger.info("[ReadingRuntime] 页面翻译已恢复");
}

function isTranslatePageMessage(message: unknown): message is { type: "translatePage" } {
  return typeof message === "object" && message !== null && "type" in message && message.type === "translatePage";
}

function isDetectPageLanguageMessage(message: unknown): message is { type: "detectPageLanguage" } {
  return typeof message === "object" && message !== null && "type" in message && message.type === "detectPageLanguage";
}

async function getPageLanguageDetection(): Promise<LanguageDetectionResult> {
  const localDetection = detectPageLanguage(document);
  try {
    await sendMessage("setTabLanguageDetection", {
      url: window.location.href,
      result: localDetection,
    });
  } catch (error) {
    logger.warn("[ReadingRuntime] 页面语言检测结果缓存失败:", error);
  }
  return localDetection;
}

async function translatePage(config: Config, detectedLanguage?: LanguageDetectionResult | null): Promise<void> {
  const langConfig = resolveEffectiveLangConfig(config.language, detectedLanguage);

  if (config.translate.displayMode === "bilingual") {
    const readingSegments = collectReadingSegments(document, config);
    logger.info(`[ReadingRuntime] 找到 ${readingSegments.length} 个阅读片段，源语言=${langConfig.sourceCode}，目标语言=${langConfig.targetCode}`);

    try {
      const batchSize = 10;
      for (let i = 0; i < readingSegments.length; i += batchSize) {
        const batch = readingSegments.slice(i, i + batchSize);
        await Promise.all(batch.map(block => translateReadingSegment(block, config, langConfig)));
      }
    } catch (error) {
      logger.error("[ReadingRuntime] 页面翻译失败:", error);
      window.dispatchEvent(new CustomEvent("lingyi:translationError", {
        detail: { message: (error as Error).message },
      }));
    }
    return;
  }

  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;

        const tagName = parent.tagName.toLowerCase();
        if (["script", "style", "noscript", "code", "pre"].includes(tagName)) {
          return NodeFilter.FILTER_REJECT;
        }

        if (parent.closest("[data-lingyi-translated], [data-lingyi-translation-host='true'], .lingyi-translation-host, .notranslate, [translate='no']")) {
          return NodeFilter.FILTER_REJECT;
        }

        const text = node.textContent?.trim() || "";
        if (countTranslationCharacters(text) < config.translate.page.minCharactersPerNode) {
          return NodeFilter.FILTER_REJECT;
        }
        if (countWords(text) < config.translate.page.minWordsPerNode && !containsDenseScriptText(text)) {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      },
    }
  );

  const textNodes: Text[] = [];
  let node: Text | null;
  while ((node = walker.nextNode() as Text | null)) {
    textNodes.push(node);
  }

  logger.info(`[ReadingRuntime] 找到 ${textNodes.length} 个文本节点，源语言=${langConfig.sourceCode}，目标语言=${langConfig.targetCode}`);

  try {
    const batchSize = 10;
    for (let i = 0; i < textNodes.length; i += batchSize) {
      const batch = textNodes.slice(i, i + batchSize);
      await Promise.all(batch.map(node => translateNode(node, config, langConfig)));
    }
  } catch (error) {
    logger.error("[ReadingRuntime] 页面翻译失败:", error);
    window.dispatchEvent(new CustomEvent("lingyi:translationError", {
      detail: { message: (error as Error).message },
    }));
  }
}

async function translateReadingSegment(block: ReadingSegment, config: Config, langConfig: { sourceCode: string; targetCode: string }): Promise<void> {
  if (!block.text) return;
  if (langConfig.sourceCode === langConfig.targetCode) {
    logger.info("[ReadingRuntime] 源语言与目标语言相同，跳过翻译请求");
    return;
  }
  if (shouldSkipTextTranslation(block.text, langConfig.targetCode, config.translate.page.enableTargetLanguageSkip)) {
    logger.info("[ReadingRuntime] 文本已是目标语言，跳过翻译请求");
    return;
  }

  try {
    const providerConfig = getActiveProvider(config);
    if (!providerConfig) {
      logger.warn("[ReadingRuntime] 未找到活动的翻译 Provider");
      return;
    }

    // 先显示 loading 状态
    const shadowStyles = buildShadowStyles(config.translate.translationNodeStyle);
    mountBilingualLoadingPlaceholder(block, shadowStyles);

    const cacheKey = await generateCacheKey(block.text, langConfig, config.translate.providerId);
    const translation = await sendMessage("enqueueTranslateRequest", {
      text: block.text,
      langConfig,
      providerConfig,
      hash: cacheKey,
    });

    // 更新 loading 占位符为实际译文
    updateLoadingPlaceholder(block, translation, shadowStyles);
  } catch (error) {
    logger.error("[ReadingRuntime] 翻译阅读片段失败:", error);
    window.dispatchEvent(new CustomEvent("lingyi:translationError", {
      detail: { message: (error as Error).message },
    }));
  }
}

async function translateNode(node: Text, config: Config, langConfig: { sourceCode: string; targetCode: string }): Promise<void> {
  const originalText = node.textContent?.trim() || "";
  if (!originalText) return;
  if (langConfig.sourceCode === langConfig.targetCode) {
    logger.info("[ReadingRuntime] 源语言与目标语言相同，跳过翻译请求");
    return;
  }
  if (shouldSkipTextTranslation(originalText, langConfig.targetCode, config.translate.page.enableTargetLanguageSkip)) {
    logger.info("[ReadingRuntime] 文本已是目标语言，跳过翻译请求");
    return;
  }

  try {
    const providerConfig = getActiveProvider(config);
    if (!providerConfig) {
      logger.warn("[ReadingRuntime] 未找到活动的翻译 Provider");
      return;
    }

    const cacheKey = await generateCacheKey(originalText, langConfig, config.translate.providerId);

    const translation = await sendMessage("enqueueTranslateRequest", {
      text: originalText,
      langConfig,
      providerConfig,
      hash: cacheKey,
    });

    insertTranslation(node, translation, config);
  } catch (error) {
    logger.error("[ReadingRuntime] 翻译节点失败:", error);
    window.dispatchEvent(new CustomEvent("lingyi:translationError", {
      detail: { message: (error as Error).message },
    }));
  }
}

function getActiveProvider(config: Config): TranslateProviderConfig | null {
  const providerId = config.translate.providerId;
  const provider = config.providersConfig.find(p => p.id === providerId);
  if (!provider || !provider.enabled) return null;
  return provider;
}

async function generateCacheKey(
  text: string,
  langConfig: { sourceCode: string; targetCode: string },
  providerId: string,
): Promise<string> {
  return Sha256Hex(text, langConfig.sourceCode, langConfig.targetCode, providerId);
}

/**
 * 在 DOM 中插入翻译结果
 *
 * 使用 Shadow DOM 隔离译文样式，防止宿主页面 CSS 覆盖。
 * 每个翻译容器创建独立的 Shadow Root。
 *
 * 样式来源：config.translate.translationNodeStyle（preset / isCustom+customCSS）
 */
function insertTranslation(node: Text, translation: string, config: Config): void {
  const parent = node.parentElement;
  if (!parent) return;

  // 保存原文（替换模式恢复用）
  originalTextMap.set(parent, node.textContent || "");
  parent.setAttribute("data-lingyi-translated", "true");

  const translationCSS = getTranslationNodeCSS(config.translate.translationNodeStyle);
  const wrapper = document.createElement("span");
  wrapper.setAttribute("data-lingyi-translation", "true");
  wrapper.setAttribute("data-lingyi-original", node.textContent || "");
  wrapper.textContent = translation;
  if (translationCSS) {
    wrapper.style.cssText = translationCSS;
  }
  parent.replaceChild(wrapper, node);
}
