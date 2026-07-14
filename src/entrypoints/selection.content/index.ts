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

const HOST_ID = "lingyi-selection-shadow-host";
const STYLE_VERSION = "glass-v3";

declare global {
  interface Window {
    __lingyiSelectionCleanup?: () => void;
  }
}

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
  if (!toolbar || !shadowHost) return;

  toolbar.innerHTML = `
    <div class="lingyi-toolbar-header">
      <div class="lingyi-toolbar-original">${escapeHtml(original)}</div>
    </div>
    <div class="lingyi-toolbar-translation">${escapeHtml(translation)}</div>
  `;

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
    positionToolbar(getSelectionAnchorRect(selection.getRangeAt(0)));
  } else {
    shadowHost.style.top = "24px";
    shadowHost.style.left = "50%";
    shadowHost.style.transform = "translateX(-50%)";
  }

  toolbar.classList.add("visible");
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

  currentSelection = text;

  const range = selection.getRangeAt(0);
  const rect = getSelectionAnchorRect(range);

  await showToolbar(text, rect, config);
}

async function showToolbar(text: string, rect: DOMRect, config: Config) {
  if (!toolbar || !shadowHost) return;
  if (!config.selectionToolbar.enabled) return;
  if (!config.selectionToolbar.features.translate.enabled) return;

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

    const translation = await sendMessage("enqueueTranslateRequest", {
      text,
      langConfig: {
        sourceCode: config.language.sourceCode,
        targetCode: config.language.targetCode,
      },
      providerConfig,
      hash: cacheKey,
    });

    toolbar.innerHTML = `
      <div class="lingyi-toolbar-header">
        <div class="lingyi-toolbar-original">${escapeHtml(text)}</div>
      </div>
      <div class="lingyi-toolbar-translation">${escapeHtml(translation)}</div>
    `;
  } catch (error) {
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
