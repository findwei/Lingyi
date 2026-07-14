type ProviderRole = "source" | "target";

const GOOGLE_LANGUAGE_MAP: Record<string, string> = {
  cmn: "zh-CN",
  eng: "en",
  jpn: "ja",
  kor: "ko",
  fra: "fr",
  deu: "de",
  spa: "es",
  rus: "ru",
  zho: "zh-CN",
};

const MICROSOFT_LANGUAGE_MAP: Record<string, string> = {
  cmn: "zh-Hans",
  eng: "en",
  jpn: "ja",
  kor: "ko",
  fra: "fr",
  deu: "de",
  spa: "es",
  rus: "ru",
  zho: "zh-Hans",
};

/**
 * 转换为 Google 网页翻译接口语言码。
 *
 * @throws 当目标语言为 auto 或未知三位语言码时抛出错误。
 */
export function toGoogleLangCode(code: string, role: ProviderRole): string {
  return toProviderLangCode(code, role, GOOGLE_LANGUAGE_MAP, "Google Translate");
}

/**
 * 转换为 Microsoft Edge 翻译接口语言码。
 *
 * @throws 当目标语言为 auto 或未知三位语言码时抛出错误。
 */
export function toMicrosoftLangCode(code: string, role: ProviderRole): string {
  return toProviderLangCode(code, role, MICROSOFT_LANGUAGE_MAP, "Microsoft Translator");
}

/** DeepLX 使用大写语言码，调用方再做 provider 特定格式化。 */
export function toDeepLXLangCode(code: string, role: ProviderRole): string {
  return toProviderLangCode(code, role, GOOGLE_LANGUAGE_MAP, "DeepLX");
}

function toProviderLangCode(
  code: string,
  role: ProviderRole,
  languageMap: Record<string, string>,
  providerName: string,
): string {
  const normalized = code.trim().toLowerCase();

  if (normalized === "auto") {
    if (role === "source") return "auto";
    throw new Error(`${providerName} 目标语言不能使用自动检测`);
  }

  const mapped = languageMap[normalized];
  if (mapped) return mapped;

  if (/^[a-z]{2}(-[a-z]{2,4})?$/i.test(normalized)) {
    return normalized;
  }

  throw new Error(`${providerName} 暂不支持语言代码: ${code}`);
}
