/**
 * Side Content Script — 悬浮翻译操作坞
 *
 * 使用 Shadow DOM 完全隔离宿主页面样式。
 * macOS 风格：玻璃拟态操作坞 + System Blue 主操作 + 设置快捷入口。
 */
import { browser, defineContentScript, storage } from "#imports";
import { sendMessage } from "@/utils/message";
import { logger } from "@/utils/logger";
import type { Config } from "@/types/config/config";
import { getLocalConfig } from "@/utils/config/storage";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";

const HOST_ID = "lingyi-side-shadow-host";
const STYLE_VERSION = "glass-v3";

let shadowHost: HTMLElement | null = null;
let floatingDock: HTMLElement | null = null;
let translateButton: HTMLButtonElement | null = null;
let dockStyleEl: HTMLStyleElement | null = null;

// ── 拖动状态 ──
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let dragStartLeft = 0;
let dragStartTop = 0;
let hasMoved = false;
let dragListenersActive = false;
const DRAG_THRESHOLD = 3;
const EDGE_OFFSET = 0; // 贴边偏移 px

// ── 翻译状态 ──
let isPageTranslated = false;
let floatingButtonConfigWatcherRegistered = false;
let floatingButtonEventsRegistered = false;

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    removeFloatingDockHost();
  });
}

export default defineContentScript({
  matches: ["<all_urls>"],
  cssInjectionMode: "manual",
  runAt: "document_idle",

  async main() {
    logger.info("[FloatingDock] 悬浮操作坞 Content Script 已加载");

    registerFloatingButtonConfigWatcher();
    registerFloatingButtonEvents();

    const config = await getLocalConfig();
    applyFloatingDockConfig(config);

    logger.info("[FloatingDock] 悬浮操作坞已初始化 (Shadow DOM)");
  },
});

function isBlocked(config: Config, url: string): boolean {
  const disabledPatterns = config.floatingButton?.disabledFloatingButtonPatterns ?? [];
  const blockedByFeature = disabledPatterns.some(pattern => {
    try {
      return new RegExp(pattern).test(url);
    } catch {
      return false;
    }
  });
  if (blockedByFeature) return true;

  const siteControl = config.siteControl;
  if (!siteControl) return false;

  if (siteControl.mode === "blacklist") {
    return (siteControl.blacklistPatterns ?? []).some(pattern => {
      try {
        return new RegExp(pattern).test(url);
      } catch {
        return false;
      }
    });
  }

  if (siteControl.mode === "whitelist") {
    return !(siteControl.whitelistPatterns ?? []).some(pattern => {
      try {
        return new RegExp(pattern).test(url);
      } catch {
        return false;
      }
    });
  }

  return false;
}

/** 玻璃操作坞样式 — 注入 Shadow DOM 内部 */
const DOCK_STYLES = `
  :host {
    all: initial;
    display: flex;
    --lingyi-blue: #007aff;
    --lingyi-blue-hover: #0a84ff;
    --lingyi-blue-deep: #0055d4;
    --lingyi-glass-bg: rgba(255, 255, 255, 0.52);
    --lingyi-glass-border: rgba(255, 255, 255, 0.78);
    --lingyi-glass-highlight: rgba(255, 255, 255, 0.92);
    --lingyi-control-bg: rgba(255, 255, 255, 0.34);
    --lingyi-control-hover: rgba(255, 255, 255, 0.82);
    --lingyi-text: #1d1d1f;
    --lingyi-text-muted: rgba(60, 60, 67, 0.72);
    --lingyi-shadow-blue: rgba(0, 122, 255, 0.26);
    --lingyi-shadow-soft: rgba(0, 0, 0, 0.16);
    --lingyi-radius-pill: 999px;
    --lingyi-ease: cubic-bezier(0.22, 1, 0.36, 1);
    position: fixed;
    z-index: 2147483646;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif;
  }

  .lingyi-floating-dock {
    display: flex;
    align-items: center;
    gap: 6px;
    width: auto;
    max-width: 48px;
    min-height: 48px;
    padding: 4px;
    overflow: hidden;
    border-radius: var(--lingyi-radius-pill);
    background:
      radial-gradient(circle at 18% 0%, var(--lingyi-glass-highlight), transparent 38%),
      linear-gradient(135deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.24)),
      var(--lingyi-glass-bg);
    border: 1px solid var(--lingyi-glass-border);
    box-shadow:
      0 22px 56px var(--lingyi-shadow-soft),
      0 10px 30px var(--lingyi-shadow-blue),
      inset 0 1px 0 rgba(255, 255, 255, 0.9),
      inset 0 -1px 0 rgba(255, 255, 255, 0.22);
    backdrop-filter: blur(36px) saturate(220%);
    -webkit-backdrop-filter: blur(36px) saturate(220%);
    color: var(--lingyi-text);
    pointer-events: auto;
    cursor: grab;
    transition:
      max-width 260ms var(--lingyi-ease),
      box-shadow 200ms ease,
      transform 200ms ease;
    user-select: none;
  }

  .lingyi-floating-dock.dragging {
    cursor: grabbing;
    box-shadow:
      0 22px 44px rgba(0, 0, 0, 0.22),
      0 10px 28px rgba(0, 122, 255, 0.38),
      inset 0 1px 0 rgba(255, 255, 255, 0.55);
  }

  .lingyi-floating-dock:hover,
  .lingyi-floating-dock:focus-within,
  .lingyi-floating-dock.expanded {
    max-width: 200px;
    box-shadow:
      0 18px 42px var(--lingyi-shadow-soft),
      0 8px 24px rgba(0, 122, 255, 0.34),
      inset 0 1px 0 rgba(255, 255, 255, 0.6);
  }

  /* ── 贴边 + 自适应展开 ── */
  /* 左侧：贴左边缘，默认隐藏左半边，hover 向右展开 */
  :host([data-side="left"]) { justify-content: flex-start; }
  :host([data-side="left"]) .lingyi-floating-dock {
    max-width: 44px;
    border-top-left-radius: 0;
    border-bottom-left-radius: 0;
  }
  :host([data-side="left"]) .lingyi-floating-dock:hover,
  :host([data-side="left"]) .lingyi-floating-dock:focus-within,
  :host([data-side="left"]) .lingyi-floating-dock.expanded,
  :host([data-side="left"]) .lingyi-floating-dock.dragging {
    max-width: 200px;
  }

  /* 右侧：贴右边缘，翻译按钮不动，向左展开露出设置按钮 */
  :host([data-side="right"]) { justify-content: flex-end; }
  :host([data-side="right"]) .lingyi-floating-dock {
    flex-direction: row-reverse;
    max-width: 44px;
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }
  :host([data-side="right"]) .lingyi-floating-dock:hover,
  :host([data-side="right"]) .lingyi-floating-dock:focus-within,
  :host([data-side="right"]) .lingyi-floating-dock.expanded,
  :host([data-side="right"]) .lingyi-floating-dock.dragging {
    max-width: 200px;
  }

  .lingyi-action {
    all: unset;
    box-sizing: border-box;
    width: 40px;
    height: 40px;
    border-radius: var(--lingyi-radius-pill);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    cursor: pointer;
    color: var(--lingyi-text);
    position: relative;
    transition:
      transform 160ms var(--lingyi-ease),
      background-color 160ms ease,
      opacity 160ms ease;
  }

  .lingyi-action svg {
    width: 19px;
    height: 19px;
    display: block;
  }

  .lingyi-action-primary {
    color: white;
    background: linear-gradient(145deg, #39a0ff 0%, var(--lingyi-blue) 52%, var(--lingyi-blue-deep) 100%);
    box-shadow:
      0 5px 16px rgba(0, 122, 255, 0.34),
      inset 0 0.5px 0 rgba(255, 255, 255, 0.35);
  }

  .lingyi-action-secondary {
    background: var(--lingyi-control-bg);
    color: var(--lingyi-text-muted);
  }

  .lingyi-action:hover {
    transform: translateY(-1px) scale(1.04);
  }

  .lingyi-action-secondary:hover {
    background: var(--lingyi-control-hover);
    color: var(--lingyi-text);
  }

  .lingyi-action:active {
    transform: scale(0.94);
  }

  .lingyi-action:focus-visible {
    outline: 2px solid rgba(0, 122, 255, 0.72);
    outline-offset: 2px;
  }

  .lingyi-action-label {
    max-width: 0;
    overflow: hidden;
    white-space: nowrap;
    opacity: 0;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--lingyi-text);
    transition:
      max-width 260ms var(--lingyi-ease),
      opacity 180ms ease;
  }

  .lingyi-floating-dock:hover .lingyi-action-label,
  .lingyi-floating-dock:focus-within .lingyi-action-label,
  .lingyi-floating-dock.expanded .lingyi-action-label {
    max-width: 64px;
    opacity: 1;
  }

  .lingyi-floating-dock.translating .lingyi-action-primary {
    animation: lingyi-pulse 1.25s ease-in-out infinite;
  }

  .lingyi-floating-dock.error .lingyi-action-primary {
    background: linear-gradient(145deg, #ff6961 0%, #ff3b30 100%);
  }

  .lingyi-floating-dock.translated .lingyi-action-primary {
    animation: none;
    box-shadow:
      0 5px 16px rgba(0, 122, 255, 0.34),
      inset 0 0.5px 0 rgba(255, 255, 255, 0.35);
  }

  @keyframes lingyi-pulse {
    0%, 100% { box-shadow: 0 5px 16px rgba(0, 122, 255, 0.34), 0 0 0 0 rgba(0, 122, 255, 0.28); }
    50% { box-shadow: 0 5px 16px rgba(0, 122, 255, 0.28), 0 0 0 8px rgba(0, 122, 255, 0); }
  }

  @media (prefers-color-scheme: dark) {
    :host {
      --lingyi-glass-bg: rgba(28, 28, 30, 0.52);
      --lingyi-glass-border: rgba(255, 255, 255, 0.24);
      --lingyi-glass-highlight: rgba(255, 255, 255, 0.16);
      --lingyi-control-bg: rgba(255, 255, 255, 0.08);
      --lingyi-control-hover: rgba(255, 255, 255, 0.18);
      --lingyi-text: #f5f5f7;
      --lingyi-text-muted: rgba(235, 235, 245, 0.66);
      --lingyi-shadow-soft: rgba(0, 0, 0, 0.42);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.001ms !important;
      transition-duration: 0.001ms !important;
    }
  }
`;

function registerFloatingButtonConfigWatcher(): void {
  if (floatingButtonConfigWatcherRegistered) return;
  floatingButtonConfigWatcherRegistered = true;

  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const change = changes[CONFIG_STORAGE_KEY];
    if (!change?.newValue) return;

    const config = change.newValue as Config;
    applyFloatingDockConfig(config);
  });
}

function registerFloatingButtonEvents(): void {
  if (floatingButtonEventsRegistered) return;
  floatingButtonEventsRegistered = true;

  window.addEventListener("lingyi:translationComplete", () => {
    setTranslateBusy(false);
    setTranslateUI(true);
  });
  window.addEventListener("lingyi:restoreComplete", () => {
    setTranslateUI(false);
  });
  window.addEventListener("lingyi:translationError", () => {
    setTranslateBusy(false);
    showTemporaryError();
  });
}

function removeFloatingDockHost(): void {
  document.getElementById(HOST_ID)?.remove();
  shadowHost = null;
  floatingDock = null;
  translateButton = null;
  dockStyleEl = null;
  dragListenersActive = false;
}

function refreshDockStyles(): void {
  if (dockStyleEl) {
    dockStyleEl.textContent = DOCK_STYLES;
  }
}

function applyFloatingDockConfig(config: Config): void {
  // 防御性处理：如果 storage 中的旧配置缺少 floatingButton 字段，使用默认值
  if (!config.floatingButton) {
    logger.warn("[FloatingDock] 配置中缺少 floatingButton 字段，使用默认值");
    config.floatingButton = {
      enabled: true,
      position: 0.66,
      side: "right",
      disabledFloatingButtonPatterns: [],
      clickAction: "translate",
      locked: false,
    };
  }

  const shouldShow = config.floatingButton.enabled && !isBlocked(config, window.location.href);
  logger.info(`[FloatingDock] applyConfig: enabled=${config.floatingButton.enabled}, isBlocked=${isBlocked(config, window.location.href)}, shouldShow=${shouldShow}`);

  if (!shouldShow) {
    removeFloatingDockHost();
    return;
  }

  if (!shadowHost || shadowHost.dataset.styleVersion !== STYLE_VERSION) {
    removeFloatingDockHost();
    createShadowFloatingDock(config);
    return;
  }

  refreshDockStyles();
  updatePosition(config, shadowHost);
  setDragListeners(!config.floatingButton.locked);
}

/** 创建 Shadow DOM 悬浮操作坞 */
function createShadowFloatingDock(config: Config) {
  removeFloatingDockHost();

  shadowHost = document.createElement("div");
  shadowHost.id = HOST_ID;
  shadowHost.dataset.styleVersion = STYLE_VERSION;
  shadowHost.className = "notranslate";
  shadowHost.setAttribute("translate", "no");
  shadowHost.dataset.side = config.floatingButton.side;

  const shadow = shadowHost.attachShadow({ mode: "closed" });

  dockStyleEl = document.createElement("style");
  dockStyleEl.textContent = DOCK_STYLES;
  shadow.appendChild(dockStyleEl);

  floatingDock = document.createElement("div");
  floatingDock.className = "lingyi-floating-dock notranslate";
  floatingDock.setAttribute("role", "toolbar");
  floatingDock.setAttribute("aria-label", "灵译悬浮操作");
  floatingDock.setAttribute("translate", "no");

  const settingsButton = createActionButton({
    className: "lingyi-action lingyi-action-secondary",
    title: "打开悬浮操作坞设置",
    icon: settingsIcon(),
  });
  settingsButton.addEventListener("click", () => {
    void handleOpenSettingsClick();
  });

  translateButton = createActionButton({
    className: "lingyi-action lingyi-action-primary",
    title: "翻译此页面",
    icon: translateIcon(),
  });
  translateButton.addEventListener("click", () => {
    handleTranslatePageClick();
  });

  const label = document.createElement("span");
  label.className = "lingyi-action-label";
  label.textContent = "翻译页面";

  floatingDock.append(translateButton, label, settingsButton);
  shadow.appendChild(floatingDock);

  // ── 拖动事件 ──
  setDragListeners(!config.floatingButton.locked);

  updatePosition(config, shadowHost);
  document.body.appendChild(shadowHost);

  if (document.querySelector('[data-lingyi-translated="true"]')) {
    isPageTranslated = true;
    setTranslateUI(true);
  }
}

function createActionButton(options: { className: string; title: string; icon: string }): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = options.className;
  button.title = options.title;
  button.setAttribute("aria-label", options.title);
  button.innerHTML = options.icon;
  return button;
}

function updatePosition(config: Config, host: HTMLElement) {
  const topPercent = Math.round(config.floatingButton.position * 100);
  host.dataset.side = config.floatingButton.side;
  host.style.top = `${topPercent}%`;
  host.style.transform = "translateY(-50%)";

  if (config.floatingButton.side === "left") {
    host.style.left = `${EDGE_OFFSET}px`;
    host.style.right = "";
  } else {
    host.style.right = `${EDGE_OFFSET}px`;
    host.style.left = "";
  }
}

function handleTranslatePageClick() {
  if (!floatingDock || !translateButton) return;
  if (hasMoved) return; // 拖动不触发点击

  if (isPageTranslated) {
    // 取消翻译 → 恢复原文
    logger.info("[FloatingDock] 取消页面翻译，恢复原文");
    window.dispatchEvent(new CustomEvent("lingyi:restorePage"));
    setTranslateUI(false);
  } else {
    // 执行翻译
    logger.info("[FloatingDock] 触发页面翻译");
    setTranslateBusy(true);
    window.dispatchEvent(new CustomEvent("lingyi:translatePage"));
  }
}

async function handleOpenSettingsClick() {
  try {
    await sendMessage("openOptionsPage", { section: "floating-button" });
  } catch (error) {
    showTemporaryError();
    logger.error("[FloatingDock] 打开悬浮操作坞设置失败:", error);
  }
}

function setTranslateBusy(isBusy: boolean) {
  if (!floatingDock) return;
  floatingDock.classList.toggle("translating", isBusy);
}

/** 更新翻译按钮 UI 状态 */
function setTranslateUI(translated: boolean): void {
  isPageTranslated = translated;
  if (!floatingDock || !translateButton) return;

  floatingDock.classList.toggle("translated", translated);
  translateButton.setAttribute("aria-label", translated ? "取消翻译" : "翻译此页面");
  translateButton.title = translated ? "取消翻译 — 点击恢复原文" : "翻译此页面";

  const label = floatingDock.querySelector(".lingyi-action-label");
  if (label) label.textContent = translated ? "取消翻译" : "翻译页面";
}

function showTemporaryError() {
  if (!floatingDock) return;
  floatingDock.classList.add("error", "expanded");
  window.setTimeout(() => {
    floatingDock?.classList.remove("error", "expanded");
  }, 1600);
}

// ── 拖动处理 ──

function onDragStart(e: PointerEvent): void {
  isDragging = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  const hostRect = shadowHost!.getBoundingClientRect();
  dragStartLeft = hostRect.left;
  dragStartTop = hostRect.top;
  hasMoved = false;
}

function onDragMove(e: PointerEvent): void {
  if (!isDragging || !shadowHost) return;
  const deltaX = e.clientX - dragStartX;
  const deltaY = e.clientY - dragStartY;
  if (Math.abs(deltaX) > DRAG_THRESHOLD || Math.abs(deltaY) > DRAG_THRESHOLD) {
    hasMoved = true;
  }
  if (!hasMoved) return;

  // 确认是拖动后：capture pointer，切换到自由定位模式
  if (!floatingDock!.hasPointerCapture(e.pointerId)) {
    floatingDock!.setPointerCapture(e.pointerId);
    floatingDock!.classList.add("dragging");
    shadowHost.style.right = "";
    shadowHost.style.left = `${dragStartLeft}px`;
    shadowHost.style.transform = "none";
  }

  const dockRect = floatingDock!.getBoundingClientRect();
  const newLeft = dragStartLeft + deltaX;
  const newTop = dragStartTop + deltaY;

  const clampedLeft = Math.max(0, Math.min(newLeft, window.innerWidth - dockRect.width));
  const clampedTop = Math.max(0, Math.min(newTop, window.innerHeight - dockRect.height));

  shadowHost.style.left = `${clampedLeft}px`;
  shadowHost.style.top = `${clampedTop}px`;
}

function onDragEnd(e: PointerEvent): void {
  if (!isDragging) return;
  isDragging = false;

  // 释放 pointer capture（仅拖动时持有）
  if (floatingDock!.hasPointerCapture(e.pointerId)) {
    floatingDock!.releasePointerCapture(e.pointerId);
    floatingDock!.classList.remove("dragging");
  }

  if (!hasMoved || !shadowHost) return;

  const hostRect = shadowHost.getBoundingClientRect();

  // 垂直位置：用元素中心点计算百分比
  const centerY = hostRect.top + hostRect.height / 2;
  const position = centerY / window.innerHeight;

  // 水平方向：贴边到最近的边缘
  const centerX = hostRect.left + hostRect.width / 2;
  const distToLeft = centerX;
  const distToRight = window.innerWidth - centerX;
  const side: "left" | "right" = distToLeft <= distToRight ? "left" : "right";

  void savePosition(position, side);

  // 贴边恢复
  shadowHost.style.top = `${Math.round(position * 100)}%`;
  shadowHost.style.transform = "translateY(-50%)";
  if (side === "left") {
    shadowHost.style.left = `${EDGE_OFFSET}px`;
    shadowHost.style.right = "";
  } else {
    shadowHost.style.right = `${EDGE_OFFSET}px`;
    shadowHost.style.left = "";
  }
  shadowHost.dataset.side = side;
}

/** 保存拖动后的位置和左右侧到 storage.local */
async function savePosition(position: number, side: "left" | "right"): Promise<void> {
  try {
    const clamped = Math.max(0, Math.min(1, position));
    const config = structuredClone(await getLocalConfig());
    config.floatingButton.position = clamped;
    config.floatingButton.side = side;
    await storage.setItem<Config>(`local:${CONFIG_STORAGE_KEY}`, config);
  } catch (error) {
    logger.error("[FloatingDock] 保存拖动位置失败:", error);
  }
}

/** 启用/禁用拖动监听器（防止重复绑定） */
function setDragListeners(active: boolean): void {
  if (!floatingDock || dragListenersActive === active) return;
  if (active) {
    floatingDock.addEventListener("pointerdown", onDragStart);
    floatingDock.addEventListener("pointermove", onDragMove);
    floatingDock.addEventListener("pointerup", onDragEnd);
    floatingDock.addEventListener("pointercancel", onDragEnd);
    floatingDock.style.cursor = "grab";
  } else {
    floatingDock.removeEventListener("pointerdown", onDragStart);
    floatingDock.removeEventListener("pointermove", onDragMove);
    floatingDock.removeEventListener("pointerup", onDragEnd);
    floatingDock.removeEventListener("pointercancel", onDragEnd);
    floatingDock.style.cursor = "default";
  }
  dragListenersActive = active;
}

function translateIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04z" />
      <path d="M18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12Zm-2.62 7 1.62-4.33L19.12 17h-3.24Z" />
    </svg>
  `;
}

function settingsIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 15.5A3.5 3.5 0 1 0 12 8a3.5 3.5 0 0 0 0 7.5Z" />
      <path d="M19.43 12.98c.04-.32.07-.65.07-.98s-.02-.66-.07-.98l2.11-1.65a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.6-.22l-2.49 1a7.28 7.28 0 0 0-1.7-.98L14.5 2.42A.5.5 0 0 0 14 2h-4a.5.5 0 0 0-.5.42L9.13 5.07c-.6.24-1.18.57-1.7.98l-2.49-1a.5.5 0 0 0-.6.22l-2 3.46a.5.5 0 0 0 .12.64l2.11 1.65c-.04.32-.07.65-.07.98s.02.66.07.98l-2.11 1.65a.5.5 0 0 0-.12.64l2 3.46c.13.22.39.31.62.22l2.47-1c.52.4 1.1.73 1.7.98l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.6-.25 1.18-.58 1.7-.98l2.47 1c.23.09.49 0 .62-.22l2-3.46a.5.5 0 0 0-.12-.64l-2.11-1.65Z" />
    </svg>
  `;
}
