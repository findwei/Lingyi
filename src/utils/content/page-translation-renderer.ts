import type { Config } from "@/types/config/config";

const BLOCK_TAGS = new Set([
  "p",
  "li",
  "blockquote",
  "figcaption",
  "td",
  "th",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
]);

const SKIPPED_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "code",
  "pre",
  "input",
  "textarea",
  "select",
  "button",
  "svg",
  "canvas",
]);

const INTERACTIVE_SELECTOR = "a, button, input, textarea, select, option, label, summary";
const LINGYI_HOST_SELECTOR = "[data-lingyi-translation-host='true'], .lingyi-translation-host";

export interface ReadingSegment {
  element: HTMLElement;
  text: string;
  textHash: string;
  sourceId: string;
  placement: "inside";
}

export interface AnnotationMountState {
  sourceElement: HTMLElement;
  sourceId: string;
  textHash: string;
  host: HTMLElement;
  status: "loading" | "translated";
}

/** @deprecated Use ReadingSegment for Lingyi reading annotations. */
export type SourceBlock = ReadingSegment;
/** @deprecated Use AnnotationMountState for Lingyi reading annotations. */
export type TranslationRenderState = AnnotationMountState;

export const annotationMountState = new WeakMap<HTMLElement, AnnotationMountState>();
/** @deprecated Use annotationMountState for Lingyi reading annotations. */
export const translationRenderState = annotationMountState;

/**
 * 将页面文本归一化为适合翻译和状态比对的内容。
 */
export function normalizeSourceText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * 生成轻量稳定 hash，仅用于页面内译文节点幂等标记。
 */
export function createTextFingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * 收集自然阅读块，避免逐个替换 Text 节点导致宿主 DOM 被破坏。
 */
export function collectReadingSegments(root: ParentNode, config: Config): ReadingSegment[] {
  const ownerDocument = root instanceof Document ? root : root.ownerDocument;
  const walkerRoot = root instanceof Document ? root.body : root;
  if (!ownerDocument || !walkerRoot) return [];

  const candidates = new Map<HTMLElement, string>();
  const walker = ownerDocument.createTreeWalker(walkerRoot, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || shouldSkipElement(parent)) return NodeFilter.FILTER_REJECT;

      const block = findSourceBlock(parent);
      if (!block || shouldSkipElement(block)) return NodeFilter.FILTER_REJECT;

      const text = normalizeSourceText(node.textContent ?? "");
      return text ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });

  let node: Text | null;
  while ((node = walker.nextNode() as Text | null)) {
    const parent = node.parentElement;
    if (!parent) continue;

    const block = findSourceBlock(parent);
    if (!block || candidates.has(block)) continue;

    const text = getSourceElementText(block);
    if (text.length < config.translate.page.minCharactersPerNode) continue;
    if (countWords(text) < config.translate.page.minWordsPerNode) continue;

    candidates.set(block, text);
  }

  const occurrences = new Map<string, number>();
  return Array.from(candidates.entries()).map(([element, text]) => {
    const textHash = createTextFingerprint(text);
    const occurrence = occurrences.get(textHash) ?? 0;
    occurrences.set(textHash, occurrence + 1);

    return {
      element,
      text,
      textHash,
      sourceId: `lingyi-${textHash}-${occurrence}`,
      placement: "inside",
    };
  });
}

/** @deprecated Use collectReadingSegments for Lingyi reading annotations. */
export const collectSourceBlocks = collectReadingSegments;

export function getSourceElementText(element: HTMLElement): string {
  const parts: string[] = [];
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || parent.closest(LINGYI_HOST_SELECTOR)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let node: Text | null;
  while ((node = walker.nextNode() as Text | null)) {
    parts.push(node.textContent ?? "");
  }

  return normalizeSourceText(parts.join(" "));
}

export function mountBilingualAnnotation(block: ReadingSegment, translation: string, shadowStyles: string): HTMLElement | null {
  if (!block.element.isConnected) return null;

  const currentText = getSourceElementText(block.element);
  if (createTextFingerprint(currentText) !== block.textHash) return null;

  const existingState = annotationMountState.get(block.element);
  if (existingState?.textHash === block.textHash && existingState.host.isConnected) {
    return existingState.host;
  }

  const existingHost = findExistingTranslationHost(block);
  if (existingHost) {
    annotationMountState.set(block.element, {
      sourceElement: block.element,
      sourceId: block.sourceId,
      textHash: block.textHash,
      host: existingHost,
      status: "translated",
    });
    return existingHost;
  }

  const host = createTranslationHost(block, translation, shadowStyles);
  insertTranslationHost(block, host);

  annotationMountState.set(block.element, {
    sourceElement: block.element,
    sourceId: block.sourceId,
    textHash: block.textHash,
    host,
    status: "translated",
  });

  return host;
}

/**
 * 挂载翻译加载状态占位符（显示旋转圆圈）
 *
 * 在翻译请求发出前调用，给用户即时反馈。
 */
export function mountBilingualLoadingPlaceholder(block: ReadingSegment, shadowStyles: string): HTMLElement | null {
  if (!block.element.isConnected) return null;

  const currentText = getSourceElementText(block.element);
  if (createTextFingerprint(currentText) !== block.textHash) return null;

  // 避免重复挂载 loading
  const existingState = annotationMountState.get(block.element);
  if (existingState?.textHash === block.textHash && existingState.host.isConnected) {
    return existingState.host;
  }

  const existingHost = findExistingTranslationHost(block);
  if (existingHost) {
    annotationMountState.set(block.element, {
      sourceElement: block.element,
      sourceId: block.sourceId,
      textHash: block.textHash,
      host: existingHost,
      status: existingHost.querySelector(".lingyi-loading") ? "loading" : "translated",
    });
    return existingHost;
  }

  const host = createLoadingHost(block, shadowStyles);
  insertTranslationHost(block, host);

  annotationMountState.set(block.element, {
    sourceElement: block.element,
    sourceId: block.sourceId,
    textHash: block.textHash,
    host,
    status: "loading",
  });

  return host;
}

/**
 * 更新加载中的占位符为实际译文
 */
export function updateLoadingPlaceholder(block: ReadingSegment, translation: string, _shadowStyles: string): HTMLElement | null {
  if (!block.element.isConnected) return null;

  const existingState = annotationMountState.get(block.element);
  if (!existingState || existingState.textHash !== block.textHash) return null;

  const host = existingState.host;
  if (!host.isConnected) return null;

  const shadow = host.shadowRoot;
  if (!shadow) return null;

  // 移除 loading 内容
  const loadingContent = shadow.querySelector(".lingyi-loading-shell");
  if (loadingContent) {
    loadingContent.remove();
  }

  // 添加实际译文
  const shell = document.createElement("span");
  shell.className = "lingyi-translation-shell";

  const prefix = document.createElement("span");
  prefix.className = "lingyi-prefix";
  prefix.textContent = "译";
  shell.appendChild(prefix);

  const translationElement = document.createElement("span");
  translationElement.className = "lingyi-translation";
  translationElement.textContent = translation;
  shell.appendChild(translationElement);
  shadow.appendChild(shell);

  // 更新状态
  existingState.status = "translated";

  return host;
}

export function clearLingyiAnnotations(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-lingyi-translation-host='true']").forEach(host => host.remove());
}

/** @deprecated Use mountBilingualAnnotation for Lingyi reading annotations. */
export const renderBilingualTranslation = mountBilingualAnnotation;
/** @deprecated Use clearLingyiAnnotations for Lingyi reading annotations. */
export const cleanupBilingualTranslations = clearLingyiAnnotations;

export function shouldSkipElement(element: Element): boolean {
  const tagName = element.tagName.toLowerCase();
  if (SKIPPED_TAGS.has(tagName)) return true;
  if (element.closest(LINGYI_HOST_SELECTOR)) return true;
  if (element.closest("[data-lingyi-translated]")) return true;
  if (element.closest(".notranslate")) return true;
  if (element.closest('[translate="no"]')) return true;
  if (element.closest('[aria-hidden="true"]')) return true;
  if (element.closest(INTERACTIVE_SELECTOR)) return true;
  if (element.closest("[contenteditable='true'], [contenteditable='']")) return true;
  return false;
}

function findSourceBlock(element: HTMLElement): HTMLElement | null {
  let current: HTMLElement | null = element;
  while (current && current !== document.body) {
    if (BLOCK_TAGS.has(current.tagName.toLowerCase())) return current;
    current = current.parentElement;
  }

  return element.closest<HTMLElement>("article, section, main") ?? element;
}

function findExistingTranslationHost(block: ReadingSegment): HTMLElement | null {
  const selector = `[data-lingyi-source-id='${CSS.escape(block.sourceId)}'][data-lingyi-text-hash='${CSS.escape(block.textHash)}']`;
  if (block.placement === "inside") {
    return block.element.querySelector<HTMLElement>(selector);
  }

  const nextElement = block.element.nextElementSibling;
  return nextElement?.matches(selector) ? nextElement as HTMLElement : null;
}

function createTranslationHost(block: ReadingSegment, translation: string, shadowStyles: string): HTMLElement {
  const host = document.createElement("span");
  host.className = "notranslate lingyi-translation-host";
  host.setAttribute("data-lingyi-translation-host", "true");
  host.setAttribute("data-lingyi-source-id", block.sourceId);
  host.setAttribute("data-lingyi-text-hash", block.textHash);
  host.setAttribute("translate", "no");
  host.style.display = "block";
  host.style.font = "inherit";
  host.style.color = "inherit";
  host.style.lineHeight = "inherit";
  host.style.letterSpacing = "inherit";
  host.style.textAlign = "inherit";
  host.style.direction = "inherit";

  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = shadowStyles;
  shadow.appendChild(style);

  const shell = document.createElement("span");
  shell.className = "lingyi-translation-shell";

  const prefix = document.createElement("span");
  prefix.className = "lingyi-prefix";
  prefix.textContent = "译";
  shell.appendChild(prefix);

  const translationElement = document.createElement("span");
  translationElement.className = "lingyi-translation";
  translationElement.textContent = translation;
  shell.appendChild(translationElement);
  shadow.appendChild(shell);

  return host;
}

/**
 * 创建加载状态占位符 host（显示旋转圆圈）
 */
function createLoadingHost(block: ReadingSegment, shadowStyles: string): HTMLElement {
  const host = document.createElement("span");
  host.className = "notranslate lingyi-translation-host";
  host.setAttribute("data-lingyi-translation-host", "true");
  host.setAttribute("data-lingyi-source-id", block.sourceId);
  host.setAttribute("data-lingyi-text-hash", block.textHash);
  host.setAttribute("translate", "no");
  host.style.display = "block";
  host.style.font = "inherit";
  host.style.color = "inherit";
  host.style.lineHeight = "inherit";
  host.style.letterSpacing = "inherit";
  host.style.textAlign = "inherit";
  host.style.direction = "inherit";

  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = shadowStyles + getLoadingCSS();
  shadow.appendChild(style);

  const loadingShell = document.createElement("span");
  loadingShell.className = "lingyi-loading-shell";

  const spinner = document.createElement("span");
  spinner.className = "lingyi-spinner";
  loadingShell.appendChild(spinner);

  const text = document.createElement("span");
  text.className = "lingyi-loading-text";
  text.textContent = "翻译中...";
  loadingShell.appendChild(text);

  shadow.appendChild(loadingShell);

  return host;
}

/**
 * 生成 loading 状态的 CSS 样式
 */
function getLoadingCSS(): string {
  return `
    .lingyi-loading-shell {
      display: flex;
      align-items: center;
      gap: 0.5em;
      margin: 0.4em 0 0.72em;
      padding: 0.4em 0.56em 0.44em 0.72em;
      font-size: 0.85em;
      color: var(--lingyi-text, inherit);
      opacity: 0.6;
    }
    .lingyi-spinner {
      display: inline-block;
      width: 14px;
      height: 14px;
      border: 2px solid rgba(0, 122, 255, 0.18);
      border-top-color: var(--lingyi-accent, #007aff);
      border-radius: 50%;
      animation: lingyi-spin 0.8s linear infinite;
    }
    .lingyi-loading-text {
      color: var(--lingyi-text, inherit);
      opacity: 0.7;
    }
    @keyframes lingyi-spin {
      to { transform: rotate(360deg); }
    }
    @media (prefers-color-scheme: dark) {
      .lingyi-spinner {
        border-color: rgba(10, 132, 255, 0.22);
        border-top-color: var(--lingyi-accent, #5eacff);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .lingyi-spinner {
        animation-duration: 0.001ms !important;
      }
    }
  `;
}

function insertTranslationHost(block: ReadingSegment, host: HTMLElement): void {
  block.element.appendChild(host);
}
