import type { Config } from "@/types/config/config";

const SKIPPED_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "code",
  "pre",
  "input",
  "textarea",
  "select",
  "svg",
  "canvas",
]);

// 注意：<a> 和 <button> 的可见文本需要被翻译，所以不在此列表中
// 仅保留表单控件（用户不可直接编辑其显示文本）和其他非文本元素
const INTERACTIVE_SELECTOR = "input, textarea, select, option, label, summary";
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
 * 按翻译触发语义计数：CJK 短词信息密度高，按 2 个字符权重计算。
 */
export function countTranslationCharacters(text: string): number {
  const normalizedText = normalizeSourceText(text);
  let count = 0;
  for (const char of normalizedText) {
    if (/\s/.test(char)) continue;
    count += /[㐀-鿿぀-ヿ가-힯]/u.test(char) ? 2 : 1;
  }
  return count;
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
 * 收集自然阅读块。
 *
 * 每个直接包含文本的元素作为独立的翻译单元，
 * 译文 span 直接放在该元素内部紧跟原文之后。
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

      const text = normalizeSourceText(node.textContent ?? "");
      return text ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });

  let node: Text | null;
  while ((node = walker.nextNode() as Text | null)) {
    const parent = node.parentElement;
    if (!parent || candidates.has(parent)) continue;

    const text = getSourceElementText(parent);
    if (countTranslationCharacters(text) < config.translate.page.minCharactersPerNode) continue;
    if (countWords(text) < config.translate.page.minWordsPerNode && !containsDenseScriptText(text)) continue;

    candidates.set(parent, text);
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

/**
 * 获取元素的原文文本，仅收集直接子文本节点。
 *
 * 每个元素作为独立的翻译单元，因此只取直接文本，不递归进入子元素。
 * 子元素（如 <em>、<a>）会作为自己的翻译单元被单独收集。
 */
export function getSourceElementText(element: HTMLElement): string {
  const parts: string[] = [];
  for (const child of element.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent ?? "";
      if (text.trim()) parts.push(text);
    }
  }
  return normalizeSourceText(parts.join(" "));
}

export function containsDenseScriptText(text: string): boolean {
  return /[㐀-鿿぀-ヿ가-힯]/u.test(text);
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
  appendTranslationContent(shadow, translation);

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

function findExistingTranslationHost(block: ReadingSegment): HTMLElement | null {
  const selector = `[data-lingyi-source-id='${CSS.escape(block.sourceId)}'][data-lingyi-text-hash='${CSS.escape(block.textHash)}']`;
  // 译文 span 作为 block 的子节点，紧贴原文本内容之后
  return block.element.querySelector<HTMLElement>(selector);
}

export function shouldRenderTranslationAsBlock(sourceElement: HTMLElement): boolean {
  return sourceElement.tagName.toLowerCase() === "p";
}

function createTranslationHost(block: ReadingSegment, translation: string, shadowStyles: string): HTMLElement {
  const host = document.createElement("span");
  host.className = "notranslate lingyi-translation-host";
  host.setAttribute("data-lingyi-translation-host", "true");
  host.setAttribute("data-lingyi-source-id", block.sourceId);
  host.setAttribute("data-lingyi-text-hash", block.textHash);
  host.setAttribute("translate", "no");
  if (shouldRenderTranslationAsBlock(block.element)) {
    host.setAttribute("data-lingyi-display", "block");
    host.style.display = "block";
  }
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

  appendTranslationContent(shadow, translation);

  return host;
}

function appendTranslationContent(shadow: ShadowRoot, translation: string): void {
  const shell = document.createElement("span");
  shell.className = "lingyi-translation-shell";

  const translationElement = document.createElement("span");
  translationElement.className = "lingyi-translation";
  translationElement.textContent = translation;
  shell.appendChild(translationElement);
  shadow.appendChild(shell);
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
  if (shouldRenderTranslationAsBlock(block.element)) {
    host.setAttribute("data-lingyi-display", "block");
    host.style.display = "block";
  }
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
  // 将译文 span 作为 block 的最后一个子节点，紧贴原内容文本之后
  block.element.appendChild(host);
}
