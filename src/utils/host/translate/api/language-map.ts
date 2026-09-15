type ProviderRole = "source" | "target";

const DEEPLX_LANGUAGE_MAP: Record<string, string> = {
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

/** DeepLX 使用大写语言码，调用方再做 provider 特定格式化。 */
export function toDeepLXLangCode(code: string, role: ProviderRole): string {
  return toProviderLangCode(code, role, DEEPLX_LANGUAGE_MAP, "DeepLX");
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
