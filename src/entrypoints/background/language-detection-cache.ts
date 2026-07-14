import type { LanguageDetectionResult } from "@/utils/content/language-detection";

type TabLanguageCacheEntry = {
  tabId: number;
  url: string;
  result: LanguageDetectionResult;
  updatedAt: number;
};

const tabLanguageCache = new Map<number, TabLanguageCacheEntry>();

/**
 * 缓存当前 tab 的页面语言检测结果。
 *
 * @param tabId 浏览器 tab id。
 * @param url 检测结果对应的 URL。
 * @param result 页面语言检测结果。
 */
export function setTabLanguageDetection(tabId: number, url: string, result: LanguageDetectionResult): void {
  tabLanguageCache.set(tabId, {
    tabId,
    url,
    result,
    updatedAt: Date.now(),
  });
}

/**
 * 读取当前 tab 的页面语言检测结果。
 *
 * @param tabId 浏览器 tab id。
 * @param url 可选 URL；提供时只返回同 URL 的结果。
 * @returns 命中的检测结果。
 */
export function getTabLanguageDetection(tabId: number, url?: string): LanguageDetectionResult | null {
  const entry = tabLanguageCache.get(tabId);
  if (!entry) return null;
  if (url && entry.url !== url) return null;
  return entry.result;
}

/**
 * 清理指定 tab 的检测缓存。
 *
 * @param tabId 浏览器 tab id。
 */
export function clearTabLanguageDetection(tabId: number): void {
  tabLanguageCache.delete(tabId);
}
