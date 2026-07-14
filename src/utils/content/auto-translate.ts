import type { Config } from "@/types/config/config";

export interface AutoTranslateRule {
  id: string;
  enabled: boolean;
  pattern: string;
  languages: string[];
  action: "always" | "never";
}

/**
 * 判断字符串或正则规则是否匹配 URL。
 *
 * @param pattern 用户输入的域名、URL 片段或正则。
 * @param value 已小写化的 URL。
 * @returns 是否命中规则。
 */
export function matchesPattern(pattern: string, value: string): boolean {
  const normalizedPattern = pattern.trim().toLowerCase();
  if (!normalizedPattern) return false;

  try {
    return new RegExp(pattern).test(value);
  } catch {
    return value.includes(normalizedPattern);
  }
}

/**
 * 根据站点、页面语言和自动翻译规则判断是否自动翻译。
 *
 * @param config 当前完整配置。
 * @param url 当前页面 URL。
 * @param pageLang 页面检测语言。
 * @returns 是否应该自动翻译。
 */
export function shouldAutoTranslate(config: Config, url: string, pageLang: string | null): boolean {
  if (config.siteControl.mode === "blacklist") {
    const isBlocked = config.siteControl.blacklistPatterns.some(pattern => matchesPattern(pattern, url));
    if (isBlocked) return false;
  }

  if (config.siteControl.mode === "whitelist") {
    const isWhitelisted = config.siteControl.whitelistPatterns.some(pattern => matchesPattern(pattern, url));
    if (!isWhitelisted) return false;
  }

  const normalizedUrl = url.toLowerCase();
  const rules = getAutoTranslateRules(config);

  const legacyNeverMatched = config.translate.page.neverAutoTranslatePatterns.some(pattern => matchesPattern(pattern, normalizedUrl));
  const ruleNeverMatched = rules.some(rule => matchesAutoTranslateRule(rule, normalizedUrl, pageLang, "never"));
  if (legacyNeverMatched || ruleNeverMatched) return false;

  if (pageLang && config.translate.page.enableTargetLanguageSkip && pageLang === config.language.targetCode) {
    return false;
  }

  if (pageLang && config.translate.page.skipLanguages.includes(pageLang)) {
    return false;
  }

  const ruleAlwaysMatched = rules.some(rule => matchesAutoTranslateRule(rule, normalizedUrl, pageLang, "always"));
  if (ruleAlwaysMatched) return true;

  const hasAutoTranslatePatterns = config.translate.page.autoTranslatePatterns.length > 0;
  if (hasAutoTranslatePatterns) {
    return config.translate.page.autoTranslatePatterns.some(pattern => matchesPattern(pattern, normalizedUrl));
  }

  if (pageLang && config.translate.page.autoTranslateLanguages.length > 0) {
    return config.translate.page.autoTranslateLanguages.includes(pageLang);
  }

  return true;
}

function getAutoTranslateRules(config: Config): AutoTranslateRule[] {
  const page = config.translate.page as typeof config.translate.page & { autoTranslateRules?: AutoTranslateRule[] };
  return page.autoTranslateRules ?? [];
}

function matchesAutoTranslateRule(
  rule: AutoTranslateRule,
  url: string,
  pageLang: string | null,
  action: AutoTranslateRule["action"],
): boolean {
  if (!rule.enabled || rule.action !== action) return false;
  if (!matchesPattern(rule.pattern, url)) return false;
  return rule.languages.length === 0 || (!!pageLang && rule.languages.includes(pageLang));
}
