import type { Language } from "@/types/config/feature-configs";
import { SUPPORTED_LANGUAGE_CODES } from "@/utils/constants/languages";
import { franc } from "franc";

export type LanguageDetectionSource = "metadata" | "text" | "unknown";

export interface LanguageDetectionResult {
  code: string | null;
  confidence: number;
  source: LanguageDetectionSource;
}

export interface LanguageMetadataCandidate {
  code: string;
  source: string;
}

/** 自动源语言检测采用的最低可信度，避免低置信度结果误导用户或请求。 */
export const MIN_AUTO_SOURCE_CONFIDENCE = 0.65;

const LANGUAGE_CODE_MAP: Record<string, string> = {
  zh: "cmn",
  zho: "cmn",
  cmn: "cmn",
  "zh-cn": "cmn",
  "zh-sg": "cmn",
  "zh-hans": "cmn",
  "zh-tw": "cmn",
  "zh-hk": "cmn",
  "zh-mo": "cmn",
  "zh-hant": "cmn",
  en: "eng",
  eng: "eng",
  ja: "jpn",
  jp: "jpn",
  jpn: "jpn",
  ko: "kor",
  kr: "kor",
  kor: "kor",
  fr: "fra",
  fra: "fra",
  fre: "fra",
  de: "deu",
  deu: "deu",
  ger: "deu",
  es: "spa",
  spa: "spa",
  ru: "rus",
  rus: "rus",
};

const SKIPPED_SAMPLE_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "code",
  "pre",
  "svg",
  "canvas",
]);

/**
 * 归一化网页、provider 或检测库返回的语言码。
 *
 * @param code 原始语言码，支持 `en-US`、`zh_Hans`、ISO639-3 等格式。
 * @returns 项目内部使用的语言码；无法识别时返回短码或 null。
 */
export function normalizeLanguageCode(code: string | null | undefined): string | null {
  if (!code) return null;

  const normalized = code.trim().toLowerCase().replace(/_/g, "-");
  if (!normalized || normalized === "und" || normalized === "unknown") return null;

  const first = normalized.split(/[;,]/)[0]?.trim();
  if (!first) return null;

  const direct = LANGUAGE_CODE_MAP[first];
  if (direct) return direct;

  const [base] = first.split("-");
  return LANGUAGE_CODE_MAP[base] ?? (base.length >= 2 ? base : null);
}

/**
 * 从 HTML metadata 中提取语言候选。
 *
 * @param doc 当前页面 document。
 * @returns 按页面声明顺序排列的语言候选。
 */
export function extractLanguageMetadata(doc: Document): LanguageMetadataCandidate[] {
  const candidates: LanguageMetadataCandidate[] = [];
  const pushCandidate = (raw: string | null | undefined, source: string) => {
    if (!raw) return;
    for (const part of raw.split(/[;,]/)) {
      const code = normalizeLanguageCode(part);
      if (code) candidates.push({ code, source });
    }
  };

  pushCandidate(doc.documentElement.lang, "htmlLang");

  const selectors = [
    ['meta[http-equiv="content-language" i]', "contentLanguage"],
    ['meta[name="dc.language" i]', "dcLanguage"],
    ['meta[name="dcterms.language" i]', "dctermsLanguage"],
    ['meta[name="inlanguage" i]', "inLanguage"],
    ['meta[name="language" i]', "language"],
    ['meta[property="og:locale" i]', "ogLocale"],
    ['meta[name="twitter:lang" i]', "twitterLang"],
  ] as const;

  for (const [selector, source] of selectors) {
    const element = doc.querySelector(selector);
    pushCandidate(element?.getAttribute("content"), source);
  }

  return candidates;
}

/**
 * 从页面正文采样文本，用于本地语言检测。
 *
 * @param root 采样根节点。
 * @param maxCharacters 最大采样字符数。
 * @returns 拼接后的正文样本。
 */
export function samplePageText(root: ParentNode | null, maxCharacters = 3000): string {
  if (!root || maxCharacters <= 0) return "";

  const isDocument = typeof Document !== "undefined" && root instanceof Document;
  const doc = isDocument ? root : root.ownerDocument;
  if (!doc) return "";

  const walkerRoot = isDocument ? root.body : root;
  if (!walkerRoot) return "";

  const parts: string[] = [];
  let remaining = maxCharacters;
  const walker = doc.createTreeWalker(walkerRoot, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (shouldSkipSamplingElement(parent)) return NodeFilter.FILTER_REJECT;
      const text = node.textContent?.replace(/\s+/g, " ").trim() ?? "";
      return text ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });

  let node: Text | null;
  while (remaining > 0 && (node = walker.nextNode() as Text | null)) {
    const text = node.textContent?.replace(/\s+/g, " ").trim() ?? "";
    if (!text) continue;
    const chunk = text.slice(0, remaining);
    parts.push(chunk);
    remaining -= chunk.length;
  }

  return parts.join(" ").slice(0, maxCharacters);
}

function shouldSkipSamplingElement(element: Element): boolean {
  const tagName = element.tagName.toLowerCase();
  if (SKIPPED_SAMPLE_TAGS.has(tagName)) return true;
  if (element.closest(".lingyi-translation-host")) return true;
  if (element.closest("[data-lingyi-translation-host]")) return true;
  if (element.closest("[data-lingyi-translated]")) return true;
  if (element.closest(".notranslate")) return true;
  if (element.closest('[translate="no"]')) return true;
  if (element.closest('[aria-hidden="true"]')) return true;
  return false;
}

/**
 * 使用本地规则和 franc 检测文本语言。
 *
 * @param text 待检测文本。
 * @param minLength franc 最小检测长度。
 * @returns 检测结果；无法判断时 code 为 null。
 */
export function detectTextLanguage(text: string, minLength = 50): LanguageDetectionResult {
  const normalizedText = text.replace(/\s+/g, " ").trim();
  if (normalizedText.length < minLength) {
    const scriptCode = detectByScript(normalizedText, 0.2);
    if (scriptCode && normalizedText.length >= 12) {
      return { code: scriptCode, confidence: 0.9, source: "text" };
    }
    return { code: null, confidence: 0, source: "unknown" };
  }

  const scriptCode = detectByScript(normalizedText);
  if (scriptCode) {
    return { code: scriptCode, confidence: 0.95, source: "text" };
  }

  const detected = normalizeLanguageCode(franc(normalizedText, { minLength }));
  if (!detected) return { code: null, confidence: 0, source: "unknown" };

  return {
    code: normalizeDetectedToSupported(detected),
    confidence: SUPPORTED_LANGUAGE_CODES.some(supportedCode => supportedCode === detected) ? 0.85 : 0.65,
    source: "text",
  };
}

function detectByScript(text: string, minHanRatio = 0.35): string | null {
  const compact = text.replace(/\s+/g, "");
  if (!compact) return null;

  const han = countMatches(compact, /[㐀-鿿]/g);
  const kana = countMatches(compact, /[぀-ヿ]/g);
  const hangul = countMatches(compact, /[가-힯]/g);
  const total = compact.length;

  if (kana / total >= 0.08) return "jpn";
  if (hangul / total >= 0.2) return "kor";
  if (han / total >= minHanRatio) return "cmn";
  return null;
}

function countMatches(text: string, pattern: RegExp): number {
  return text.match(pattern)?.length ?? 0;
}

function normalizeDetectedToSupported(code: string): string {
  if (code === "zho") return "cmn";
  return code;
}

/**
 * 检测页面主语言，合并 metadata 与正文检测结果。
 *
 * @param doc 当前页面 document。
 * @returns 页面级语言检测结果。
 */
export function detectPageLanguage(doc: Document): LanguageDetectionResult {
  const metadataCandidates = extractLanguageMetadata(doc);
  const metadataCode = metadataCandidates[0]?.code ?? null;
  const textSample = [doc.title, samplePageText(doc.body)].filter(Boolean).join(" ");
  const textResult = detectTextLanguage(textSample, 80);

  if (textResult.code && metadataCode === textResult.code) {
    return { code: metadataCode, confidence: 0.95, source: "metadata" };
  }

  if (textResult.code && textSample.length >= 160) {
    return textResult;
  }

  if (metadataCode) {
    return { code: metadataCode, confidence: textResult.code ? 0.7 : 0.8, source: "metadata" };
  }

  return textResult;
}

/**
 * 根据页面检测结果解析实际翻译语言。
 *
 * @param language 全局语言配置。
 * @param detectedLanguage 页面检测语言。
 * @returns 请求时应该使用的 source/target 语言配置。
 */
export function resolveEffectiveLangConfig(
  language: Language,
  detectedLanguage: LanguageDetectionResult | null | undefined,
): { sourceCode: string; targetCode: string } {
  const detectedCode = getConfidentDetectedLanguageCode(detectedLanguage);

  return {
    sourceCode: language.sourceCode === "auto" && detectedCode ? detectedCode : language.sourceCode,
    targetCode: language.targetCode,
  };
}

/**
 * 提取可用于自动源语言展示和请求的高置信度检测语言码。
 *
 * @param detectedLanguage 页面语言检测结果。
 * @returns 达到自动检测可信度阈值的语言码；否则返回 null。
 */
export function getConfidentDetectedLanguageCode(
  detectedLanguage: LanguageDetectionResult | null | undefined,
): string | null {
  return detectedLanguage?.code && detectedLanguage.confidence >= MIN_AUTO_SOURCE_CONFIDENCE
    ? detectedLanguage.code
    : null;
}

/**
 * 判断文本是否已经是目标语言，应跳过翻译请求。
 *
 * @param text 待翻译文本。
 * @param targetCode 目标语言。
 * @param enabled 是否启用目标语言跳过。
 * @returns 是否跳过翻译。
 */
export function shouldSkipTextTranslation(text: string, targetCode: string, enabled: boolean): boolean {
  if (!enabled) return false;
  const result = detectTextLanguage(text, 50);
  return result.code === targetCode && result.confidence >= 0.85;
}
