/**
 * Quick Select Content Script — 灵译划选查译浮层
 *
 * 使用 Shadow DOM 完全隔离宿主页面样式。
 * macOS 风格：毛玻璃背景 + 大圆角 + 精致阴影。
 */
import { browser, defineContentScript } from "#imports";
import { sendMessage } from "@/utils/message";
import { logger } from "@/utils/logger";
import type { Config } from "@/types/config/config";
import { getLocalConfig } from "@/utils/config/storage";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";
import { speakText, stopSpeaking, isSpeaking, isTTSSupported } from "@/utils/tts/speak";

const HOST_ID = "lingyi-selection-shadow-host";
const STYLE_VERSION = "glass-v5";

declare global {
  interface Window {
    __lingyiSelectionCleanup?: () => void;
  }
}

/** 当前翻译结果文本（供朗读按钮使用） */
let currentTranslation: string | null = null;
/** 当前目标语言（供朗读使用，BCP 47 格式） */
let currentTargetLang: string = "zh-CN";
/** 朗读按钮 DOM 引用 */
let speakBtn: HTMLButtonElement | null = null;
/** 翻译进行中标志 —— 防止 selectionchange 误隐藏工具栏 */
let isTranslating = false;

let shadowHost: HTMLElement | null = null;
let toolbar: HTMLElement | null = null;
let toolbarStyleEl: HTMLStyleElement | null = null;
let currentSelection: string | null = null;
let currentConfig: Config | null = null;
let selectionListenersRegistered = false;
let selectionAbortController: AbortController | null = null;

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cleanupSelectionRuntime();
  });
}

export default defineContentScript({
  matches: ["<all_urls>"],
  cssInjectionMode: "manual",
  runAt: "document_idle",

  async main() {
    logger.info("[QuickSelect] 划选查译浮层 Content Script 已加载");

    window.__lingyiSelectionCleanup?.();
    window.__lingyiSelectionCleanup = cleanupSelectionRuntime;

    registerSelectionResultHandler();
    registerSelectionListeners();
    registerSelectionConfigWatcher();
    registerVisibilityChangeHandler();

    currentConfig = await getLocalConfig();
    applyQuickSelectConfig(currentConfig);

    logger.info("[QuickSelect] 划选查译浮层已初始化 (Shadow DOM)");
  },
});

function registerSelectionListeners(): void {
  if (selectionListenersRegistered) return;
  selectionListenersRegistered = true;
  selectionAbortController = new AbortController();
  const { signal } = selectionAbortController;

  document.addEventListener("mouseup", () => {
    if (!currentConfig?.selectionToolbar.enabled) return;

    // 等浏览器完成选区收敛后再显示浮层，避免与拖选过程争抢焦点。
    window.setTimeout(() => {
      if (!currentConfig?.selectionToolbar.enabled || signal.aborted) return;
      void handleSelection(currentConfig);
    }, 90);
  }, { capture: true, signal });
  document.addEventListener("selectionchange", () => {
    // 翻译进行中或朗读中时，选区变化不应隐藏工具栏
    if (isTranslating || isSpeaking()) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) hideToolbar();
  }, { capture: true, signal });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideToolbar();
  }, { capture: true, signal });
}

function registerSelectionConfigWatcher(): void {
  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const change = changes[CONFIG_STORAGE_KEY];
    if (!change?.newValue) return;

    currentConfig = change.newValue as Config;
    applyQuickSelectConfig(currentConfig);
  });
}

/** 页面切回前台时重新读取配置，防止 storage.onChanged 漏事件导致 stale config */
function registerVisibilityChangeHandler(): void {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    void getLocalConfig().then((config) => {
      currentConfig = config;
      applyQuickSelectConfig(config);
    });
  }, { signal: selectionAbortController?.signal });
}

function isSiteBlocked(config: Config, url: string): boolean {
  if (config.siteControl.mode === "blacklist") {
    return config.siteControl.blacklistPatterns.some(pattern => {
      try { return new RegExp(pattern).test(url); } catch { return false; }
    });
  }
  if (config.siteControl.mode === "whitelist") {
    return !config.siteControl.whitelistPatterns.some(pattern => {
      try { return new RegExp(pattern).test(url); } catch { return false; }
    });
  }
  return false;
}

function applyQuickSelectConfig(config: Config): void {
  const isDisabledByPattern = config.selectionToolbar.disabledSelectionToolbarPatterns.some(pattern => matchesPattern(pattern, window.location.href));
  const isBlockedBySiteControl = isSiteBlocked(config, window.location.href);
  if (!config.selectionToolbar.enabled || isDisabledByPattern || isBlockedBySiteControl) {
    hideToolbar();
    removeSelectionToolbarHost();
    logger.info("[QuickSelect] 划选查译浮层未启用");
    return;
  }

  if (!shadowHost || !toolbar || shadowHost.dataset.styleVersion !== STYLE_VERSION) {
    shadowHost?.remove();
    createShadowToolbar(config);
  }

  refreshToolbarStyles();
  if (toolbar) {
    toolbar.style.opacity = String(config.selectionToolbar.opacity / 100);
  }
}

let selectionResultHandlerRegistered = false;

function registerSelectionResultHandler() {
  if (selectionResultHandlerRegistered) return;
  selectionResultHandlerRegistered = true;

  browser.runtime.onMessage.addListener((message) => {
    if (!isShowTranslationResultMessage(message)) return false;

    if (!currentConfig?.selectionToolbar.enabled) return false;

    if (!toolbar || !shadowHost) {
      createShadowToolbar(currentConfig);
    }

    requestAnimationFrame(() => {
      showTranslationResult(message.data.original, message.data.translation);
    });

    return false;
  });
}

function isShowTranslationResultMessage(
  message: unknown,
): message is { type: "showTranslationResult"; data: { original: string; translation: string } } {
  return (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === "showTranslationResult" &&
    "data" in message &&
    typeof message.data === "object" &&
    message.data !== null &&
    "original" in message.data &&
    "translation" in message.data
  );
}

function showTranslationResult(original: string, translation: string) {
  if (!toolbar || !shadowHost || !currentConfig) return;

  stopSpeaking();
  currentTranslation = translation;
  currentTargetLang = normalizeLangForTTS(currentConfig.language.targetCode);

  renderTranslationResult(original, translation, currentConfig);

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
    positionToolbar(getSelectionAnchorRect(selection.getRangeAt(0)));
  } else {
    shadowHost.style.top = "24px";
    shadowHost.style.left = "50%";
    shadowHost.style.transform = "translateX(-50%)";
  }

  toolbar.classList.add("visible");

  // 右键菜单翻译：如果自动朗读开启，也自动朗读
  if (currentConfig.selectionToolbar.features.speak.enabled && currentConfig.selectionToolbar.features.speak.autoPlay) {
    autoSpeakTranslation(currentConfig);
  }
}

/**
 * macOS 风格工具栏样式 — 注入 Shadow DOM 内部
 */
const TOOLBAR_STYLES = `
  :host {
    all: initial;
    position: fixed;
    z-index: 2147483647;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif;
    font-size: 13px;
    line-height: 1.47;
    pointer-events: none;
    --lingyi-blue: #007aff;
    --lingyi-glass-bg: rgba(255, 255, 255, 0.52);
    --lingyi-glass-border: rgba(255, 255, 255, 0.78);
    --lingyi-glass-highlight: rgba(255, 255, 255, 0.92);
    --lingyi-text: #1d1d1f;
    --lingyi-text-muted: rgba(60, 60, 67, 0.72);
    --lingyi-shadow-blue: rgba(0, 122, 255, 0.18);
    --lingyi-shadow-soft: rgba(0, 0, 0, 0.16);
    --lingyi-ease: cubic-bezier(0.22, 1, 0.36, 1);
  }
  .lingyi-toolbar {
    display: flex;
    flex-direction: column;
    gap: 0;
    padding: 0;
    background:
      radial-gradient(circle at 18% 0%, var(--lingyi-glass-highlight), transparent 38%),
      linear-gradient(135deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.24)),
      var(--lingyi-glass-bg);
    backdrop-filter: blur(36px) saturate(220%);
    -webkit-backdrop-filter: blur(36px) saturate(220%);
    border: 1px solid var(--lingyi-glass-border);
    border-radius: 20px;
    box-shadow:
      0 18px 42px var(--lingyi-shadow-soft),
      0 8px 24px var(--lingyi-shadow-blue),
      inset 0 1px 0 rgba(255, 255, 255, 0.55);
    max-width: min(420px, calc(100vw - 24px));
    min-width: 220px;
    overflow: hidden;
    color: var(--lingyi-text);
    pointer-events: auto;
    opacity: 0;
    visibility: hidden;
    transform: translateY(6px) scale(0.98);
    transform-origin: top center;
    transition:
      opacity 160ms ease,
      visibility 160ms ease,
      transform 220ms var(--lingyi-ease),
      box-shadow 180ms ease;
    user-select: text;
  }
  .lingyi-toolbar.visible {
    opacity: 1;
    visibility: visible;
    transform: translateY(0) scale(1);
  }
  .lingyi-toolbar-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding: 12px 14px 7px;
  }
  .lingyi-toolbar-original {
    flex: 1;
    font-size: 12px;
    color: var(--lingyi-text-muted);
    max-height: 54px;
    overflow-y: auto;
    word-break: break-word;
    line-height: 1.5;
  }
  .lingyi-toolbar-translation {
    padding: 7px 14px 13px;
    font-size: 13px;
    line-height: 1.58;
    max-height: 210px;
    overflow-y: auto;
    word-break: break-word;
    color: var(--lingyi-text);
    border-top: 0.5px solid rgba(60, 60, 67, 0.12);
  }
  .lingyi-toolbar-body {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding: 7px 14px 13px;
    border-top: 0.5px solid rgba(60, 60, 67, 0.12);
  }
  .lingyi-toolbar-body .lingyi-toolbar-translation {
    flex: 1;
    padding: 0;
    max-height: 210px;
    overflow-y: auto;
    border-top: none;
  }
  .lingyi-toolbar-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: rgba(0, 122, 255, 0.10);
    color: var(--lingyi-blue);
    cursor: pointer;
    flex-shrink: 0;
    outline: none;
    user-select: none;
    -webkit-user-select: none;
    transition: background 120ms ease, transform 120ms ease;
  }
  .lingyi-toolbar-btn:hover {
    background: rgba(0, 122, 255, 0.18);
  }
  .lingyi-toolbar-btn:active {
    transform: scale(0.92);
  }
  .lingyi-toolbar-btn:focus {
    outline: none;
    box-shadow: none;
  }
  .lingyi-toolbar-btn.is-speaking {
    background: rgba(0, 122, 255, 0.28);
  }
  .lingyi-toolbar-btn svg {
    width: 14px;
    height: 14px;
    fill: currentColor;
  }
  .lingyi-toolbar-translate-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    margin: 4px 14px 12px;
    border: none;
    border-radius: 50%;
    background: var(--lingyi-blue);
    color: #fff;
    cursor: pointer;
    outline: none;
    user-select: none;
    -webkit-user-select: none;
    transition: background 120ms ease, transform 120ms ease;
  }
  .lingyi-toolbar-translate-btn:focus {
    outline: none;
    box-shadow: none;
  }
  .lingyi-toolbar-translate-btn:hover {
    background: #0066d6;
  }
  .lingyi-toolbar-translate-btn:active {
    transform: scale(0.92);
  }
  .lingyi-toolbar-translate-btn svg {
    width: 16px;
    height: 16px;
    fill: currentColor;
  }
  .lingyi-toolbar-loading {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px 14px;
    color: var(--lingyi-text-muted);
    font-size: 12px;
    gap: 7px;
  }
  .lingyi-spinner {
    display: inline-block;
    width: 12px;
    height: 12px;
    border: 2px solid rgba(0, 122, 255, 0.18);
    border-top-color: var(--lingyi-blue);
    border-radius: 50%;
    animation: lingyi-spin 0.8s linear infinite;
  }
  @keyframes lingyi-spin {
    to { transform: rotate(360deg); }
  }
  .lingyi-toolbar-error {
    padding: 9px 14px 13px;
    background: rgba(255, 59, 48, 0.08);
    color: #ff3b30;
    font-size: 12px;
    border-top: 0.5px solid rgba(255, 59, 48, 0.15);
  }
  @media (prefers-color-scheme: dark) {
    :host {
      --lingyi-glass-bg: rgba(28, 28, 30, 0.52);
      --lingyi-glass-border: rgba(255, 255, 255, 0.24);
      --lingyi-glass-highlight: rgba(255, 255, 255, 0.16);
      --lingyi-text: #f5f5f7;
      --lingyi-text-muted: rgba(235, 235, 245, 0.66);
      --lingyi-shadow-blue: rgba(10, 132, 255, 0.24);
      --lingyi-shadow-soft: rgba(0, 0, 0, 0.42);
    }
    .lingyi-toolbar-translation { border-top-color: rgba(255, 255, 255, 0.08); }
    .lingyi-spinner { border-color: rgba(10, 132, 255, 0.22); border-top-color: #0a84ff; }
    .lingyi-toolbar-error { background: rgba(255, 69, 58, 0.12); border-top-color: rgba(255, 69, 58, 0.2); color: #ff453a; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.001ms !important;
      transition-duration: 0.001ms !important;
    }
  }
`;

function removeSelectionToolbarHost(): void {
  shadowHost?.remove();
  shadowHost = null;
  toolbar = null;
  toolbarStyleEl = null;
}

function cleanupSelectionRuntime(): void {
  selectionAbortController?.abort();
  selectionAbortController = null;
  selectionListenersRegistered = false;
  selectionResultHandlerRegistered = false;
  removeSelectionToolbarHost();
}

function refreshToolbarStyles(): void {
  if (toolbarStyleEl) {
    toolbarStyleEl.textContent = TOOLBAR_STYLES;
  }
}

/**
 * 创建 Shadow DOM 划选查译浮层
 */
function createShadowToolbar(_config: Config) {
  removeSelectionToolbarHost();

  // 创建宿主元素
  shadowHost = document.createElement("div");
  shadowHost.id = HOST_ID;
  shadowHost.dataset.styleVersion = STYLE_VERSION;
  shadowHost.className = "notranslate";
  shadowHost.setAttribute("translate", "no");
  const shadow = shadowHost.attachShadow({ mode: "closed" });

  // 注入样式
  toolbarStyleEl = document.createElement("style");
  toolbarStyleEl.textContent = TOOLBAR_STYLES;
  shadow.appendChild(toolbarStyleEl);

  // 创建划选查译浮层
  toolbar = document.createElement("div");
  toolbar.className = "lingyi-toolbar notranslate";
  toolbar.setAttribute("translate", "no");
  toolbar.setAttribute("role", "status");
  toolbar.setAttribute("aria-live", "polite");
  toolbar.addEventListener("mousedown", (event) => {
    event.stopPropagation();
  });
  shadow.appendChild(toolbar);

  document.body.appendChild(shadowHost);
}

async function handleSelection(config: Config) {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return;

  const text = selection.toString().trim();
  if (text.length === 0) return;

  // 工具栏已显示且正在翻译/已有翻译结果时，不重复触发
  if (toolbar?.classList.contains("visible") && (isTranslating || currentTranslation)) return;

  currentSelection = text;

  const range = selection.getRangeAt(0);
  const rect = getSelectionAnchorRect(range);

  await showToolbar(text, rect, config);
}

async function showToolbar(text: string, rect: DOMRect, config: Config) {
  if (!toolbar || !shadowHost) return;
  if (!config.selectionToolbar.enabled) return;
  if (!config.selectionToolbar.features.translate.enabled) return;

  const autoTranslate = config.selectionToolbar.features.translate.autoTranslate;

  // 重置朗读状态
  stopSpeaking();
  currentTranslation = null;
  speakBtn = null;
  isTranslating = false;

  if (autoTranslate) {
    // ── 自动翻译模式：立即开始翻译 ─
    isTranslating = true;
    toolbar.innerHTML = `
      <div class="lingyi-toolbar-header">
        <div class="lingyi-toolbar-original">${escapeHtml(text)}</div>
      </div>
      <div class="lingyi-toolbar-loading">
        <span class="lingyi-spinner"></span>
        <span>翻译中</span>
      </div>
    `;

    positionToolbar(rect);
    toolbar.classList.add("visible");

    try {
      const providerConfig = getActiveProvider(config);
      if (!providerConfig) {
        throw new Error("未找到活动的翻译 Provider");
      }

      const cacheKey = await generateCacheKey(text, config);
      const targetLang = config.language.targetCode;

      const translation = await sendMessage("enqueueTranslateRequest", {
        text,
        langConfig: {
          sourceCode: config.language.sourceCode,
          targetCode: targetLang,
        },
        providerConfig,
        hash: cacheKey,
      });

      currentTranslation = translation;
      currentTargetLang = normalizeLangForTTS(targetLang);
      isTranslating = false;

      renderTranslationResult(text, translation, config);

      // 自动朗读
      if (config.selectionToolbar.features.speak.enabled && config.selectionToolbar.features.speak.autoPlay) {
        autoSpeakTranslation(config);
      }
    } catch (error) {
      isTranslating = false;
      logger.error("[QuickSelect] 翻译失败:", error);
      toolbar.innerHTML = `
        <div class="lingyi-toolbar-header">
          <div class="lingyi-toolbar-original">${escapeHtml(text)}</div>
        </div>
        <div class="lingyi-toolbar-error">翻译失败: ${escapeHtml((error as Error).message)}</div>
      `;
    }
  } else {
    // ── 手动翻译模式：显示翻译按钮 ──
    toolbar.innerHTML = `
      <div class="lingyi-toolbar-header">
        <div class="lingyi-toolbar-original">${escapeHtml(text)}</div>
      </div>
      <button class="lingyi-toolbar-translate-btn" title="翻译" aria-label="翻译" tabindex="-1">
        ${ICONS.translate}
      </button>
    `;

    positionToolbar(rect);
    toolbar.classList.add("visible");

    // 绑定翻译按钮事件 — mousedown 阻止焦点（防止选区消失），click 触发翻译
    const translateBtn = toolbar.querySelector(".lingyi-toolbar-translate-btn");
    translateBtn?.addEventListener("mousedown", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    translateBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      void executeManualTranslation(text, config);
    });
  }
}

/**
 * 手动翻译模式：点击翻译按钮后执行翻译
 */
async function executeManualTranslation(text: string, config: Config) {
  if (!toolbar) return;

  stopSpeaking();
  currentTranslation = null;
  speakBtn = null;

  isTranslating = true;

  toolbar.innerHTML = `
    <div class="lingyi-toolbar-header">
      <div class="lingyi-toolbar-original">${escapeHtml(text)}</div>
    </div>
    <div class="lingyi-toolbar-loading">
      <span class="lingyi-spinner"></span>
      <span>翻译中</span>
    </div>
  `;

  try {
    const providerConfig = getActiveProvider(config);
    if (!providerConfig) {
      throw new Error("未找到活动的翻译 Provider");
    }

    const cacheKey = await generateCacheKey(text, config);
    const targetLang = config.language.targetCode;

    const translation = await sendMessage("enqueueTranslateRequest", {
      text,
      langConfig: {
        sourceCode: config.language.sourceCode,
        targetCode: targetLang,
      },
      providerConfig,
      hash: cacheKey,
    });

    currentTranslation = translation;
    currentTargetLang = normalizeLangForTTS(targetLang);
    isTranslating = false;

    renderTranslationResult(text, translation, config);

    // 手动模式下也支持自动朗读（如果用户开启了）
    if (config.selectionToolbar.features.speak.enabled && config.selectionToolbar.features.speak.autoPlay) {
      autoSpeakTranslation(config);
    }
  } catch (error) {
    isTranslating = false;
    logger.error("[QuickSelect] 翻译失败:", error);
    toolbar.innerHTML = `
      <div class="lingyi-toolbar-header">
        <div class="lingyi-toolbar-original">${escapeHtml(text)}</div>
      </div>
      <div class="lingyi-toolbar-error">翻译失败: ${escapeHtml((error as Error).message)}</div>
    `;
  }
}

function hideToolbar() {
  if (toolbar) {
    toolbar.classList.remove("visible");
  }
  currentSelection = null;
}

function getSelectionAnchorRect(range: Range): DOMRect {
  const rects = Array.from(range.getClientRects()).filter(rect => rect.width > 0 && rect.height > 0);
  return rects.at(-1) ?? range.getBoundingClientRect();
}

function positionToolbar(rect: DOMRect) {
  if (!shadowHost) return;

  const GAP = 16;
  const VIEWPORT_MARGIN = 12;

  requestAnimationFrame(() => {
    if (!toolbar || !shadowHost) return;
    const toolbarRect = toolbar.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const candidates = [
      {
        top: rect.bottom + GAP,
        left: rect.left + (rect.width - toolbarRect.width) / 2,
      },
      {
        top: rect.top - toolbarRect.height - GAP,
        left: rect.left + (rect.width - toolbarRect.width) / 2,
      },
      {
        top: rect.top + (rect.height - toolbarRect.height) / 2,
        left: rect.right + GAP,
      },
      {
        top: rect.top + (rect.height - toolbarRect.height) / 2,
        left: rect.left - toolbarRect.width - GAP,
      },
    ];

    const chosen = candidates.find(candidate =>
      candidate.top >= VIEWPORT_MARGIN &&
      candidate.left >= VIEWPORT_MARGIN &&
      candidate.top + toolbarRect.height <= viewportHeight - VIEWPORT_MARGIN &&
      candidate.left + toolbarRect.width <= viewportWidth - VIEWPORT_MARGIN
    ) ?? candidates[0];

    const top = Math.max(VIEWPORT_MARGIN, Math.min(chosen.top, viewportHeight - toolbarRect.height - VIEWPORT_MARGIN));
    const left = Math.max(VIEWPORT_MARGIN, Math.min(chosen.left, viewportWidth - toolbarRect.width - VIEWPORT_MARGIN));

    shadowHost.style.top = `${top}px`;
    shadowHost.style.left = `${left}px`;
    shadowHost.style.transform = "";
  });
}

/**
 * SVG 图标常量
 */
const ICONS = {
  speaker: `<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>`,
  stop: `<svg viewBox="0 0 24 24"><path d="M6 6h12v12H6z"/></svg>`,
  translate: `<svg viewBox="0 0 24 24"><path d="M12.87 15.07l-2.54-2.51.03-.03A17.52 17.52 0 0 0 14.07 6H17V4h-7V2H8v2H1v2h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/></svg>`,
};

/**
 * 将 ISO 639-3 语言代码转换为 BCP 47 格式（用于 TTS）
 *
 * 常见映射：cmn → zh-CN, eng → en-US, jpn → ja-JP 等。
 * 若已是 BCP 47 格式（含 `-`）则直接返回。
 */
function normalizeLangForTTS(lang: string): string {
  const iso639ToBCP47: Record<string, string> = {
    cmn: "zh-CN", zho: "zh-CN", eng: "en-US", jpn: "ja-JP", kor: "ko-KR",
    fra: "fr-FR", deu: "de-DE", spa: "es-ES", rus: "ru-RU", por: "pt-BR",
    ita: "it-IT", ara: "ar-SA", hin: "hi-IN", tha: "th-TH", vie: "vi-VN",
    nld: "nl-NL", pol: "pl-PL", tur: "tr-TR", ukr: "uk-UA", ces: "cs-CZ",
    swe: "sv-SE", ron: "ro-RO", dan: "da-DK", fin: "fi-FI", nor: "nb-NO",
    hun: "hu-HU", ell: "el-GR", heb: "he-IL", ind: "id-ID", msa: "ms-MY",
  };
  const normalized = lang.toLowerCase();
  if (normalized.includes("-")) return normalized;
  return iso639ToBCP47[normalized] ?? normalized;
}

/**
 * 渲染翻译结果到工具栏（含朗读按钮）
 */
function renderTranslationResult(original: string, translation: string, config: Config) {
  if (!toolbar) return;

  const speakEnabled = config.selectionToolbar.features.speak.enabled && isTTSSupported();
  const speakBtnHtml = speakEnabled
    ? `<button class="lingyi-toolbar-btn lingyi-toolbar-speak-btn" title="朗读" aria-label="朗读">${ICONS.speaker}</button>`
    : "";

  toolbar.innerHTML = `
    <div class="lingyi-toolbar-header">
      <div class="lingyi-toolbar-original">${escapeHtml(original)}</div>
    </div>
    <div class="lingyi-toolbar-body">
      <div class="lingyi-toolbar-translation">${escapeHtml(translation)}</div>
      ${speakBtnHtml}
    </div>
  `;

  if (speakEnabled) {
    bindSpeakButton();
  }
}

/**
 * 绑定朗读按钮点击事件
 */
function bindSpeakButton() {
  speakBtn = toolbar?.querySelector(".lingyi-toolbar-speak-btn") ?? null;
  if (!speakBtn) return;

  // mousedown 阻止焦点（防止选区消失），click 触发朗读/停止
  speakBtn.addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  speakBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isSpeaking()) {
      stopSpeaking();
      updateSpeakButtonState(false);
    } else if (currentTranslation) {
      speakText(
        currentTranslation,
        currentTargetLang,
        () => updateSpeakButtonState(false),
        () => updateSpeakButtonState(false),
      );
      updateSpeakButtonState(true);
    }
  });
}

/**
 * 更新朗读按钮的视觉状态
 */
function updateSpeakButtonState(speaking: boolean) {
  if (!speakBtn) return;
  speakBtn.innerHTML = speaking ? ICONS.stop : ICONS.speaker;
  speakBtn.title = speaking ? "停止" : "朗读";
  speakBtn.setAttribute("aria-label", speaking ? "停止" : "朗读");
  speakBtn.classList.toggle("is-speaking", speaking);
}

/**
 * 自动朗读翻译结果（内部使用，不改变按钮状态 —— 由调用者负责）
 */
function autoSpeakTranslation(_config: Config) {
  if (!currentTranslation) return;

  speakText(
    currentTranslation,
    currentTargetLang,
    () => updateSpeakButtonState(false),
    () => updateSpeakButtonState(false),
  );
  updateSpeakButtonState(true);
}

function getActiveProvider(config: Config) {
  const providerId = config.selectionToolbar.features.translate.providerId;
  const provider = config.providersConfig.find(p => p.id === providerId);
  return provider?.enabled ? provider : undefined;
}

function matchesPattern(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern).test(value);
  } catch {
    return value.toLowerCase().includes(pattern.toLowerCase());
  }
}

async function generateCacheKey(text: string, config: Config): Promise<string> {
  const data = `${text}|${config.language.sourceCode}|${config.language.targetCode}|${config.selectionToolbar.features.translate.providerId}`;
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
