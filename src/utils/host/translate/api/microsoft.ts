import { createHttpRequestError, attachRequestErrorMeta } from "@/utils/request/retry-policy";
import { toMicrosoftLangCode } from "./language-map";

const MICROSOFT_AUTH_URL = "https://edge.microsoft.com/translate/auth";
const MICROSOFT_TRANSLATE_URL = "https://api-edge.cognitive.microsofttranslator.com/translate";
const TOKEN_TTL_MS = 8 * 60 * 1000;

let cachedToken: { value: string; expiresAt: number } | null = null;

/** 清空 Microsoft token 缓存，供测试和 401/403 恢复使用。 */
export function resetMicrosoftTokenCache() {
  cachedToken = null;
}

/** Microsoft Edge 翻译接口（单条包装）。 */
export async function microsoftTranslate(
  sourceText: string,
  langConfig: { sourceCode: string; targetCode: string },
): Promise<string> {
  const translations = await microsoftTranslateBatch([sourceText], langConfig);
  return translations[0];
}

/**
 * Microsoft Edge 批量翻译接口。
 *
 * 该链路通过 Edge 翻译公开 token 接口获取临时 token，免用户 API Key。
 * 它适合基础翻译，但属于网页端能力，可能受限流或接口变更影响。
 */
export async function microsoftTranslateBatch(
  sourceTexts: string[],
  langConfig: { sourceCode: string; targetCode: string },
): Promise<string[]> {
  if (sourceTexts.length === 0) return [];

  const fromLang = toMicrosoftLangCode(langConfig.sourceCode, "source");
  const toLang = toMicrosoftLangCode(langConfig.targetCode, "target");
  const token = await getMicrosoftToken();
  const params = new URLSearchParams({
    from: fromLang === "auto" ? "" : fromLang,
    to: toLang,
    "api-version": "3.0",
    includeSentenceLength: "true",
    textType: "html",
  });

  const response = await fetch(`${MICROSOFT_TRANSLATE_URL}?${params.toString()}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Ocp-Apim-Subscription-Key": token,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(sourceTexts.map(text => ({ Text: text }))),
  }).catch((error) => {
    throw attachRequestErrorMeta(new Error(`Microsoft Translator 网络错误: ${(error as Error).message}`), {
      provider: "Microsoft Translator",
      kind: "network",
      isRetryable: true,
    });
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) cachedToken = null;
    throw await createHttpRequestError("Microsoft Translator", response);
  }

  const result = await response.json();
  if (!Array.isArray(result) || result.length !== sourceTexts.length) {
    throw attachRequestErrorMeta(
      new Error(`Microsoft Translator 返回格式异常: 期望 ${sourceTexts.length} 条，实际 ${Array.isArray(result) ? result.length : "非数组"}`),
      { provider: "Microsoft Translator", kind: "parse", isRetryable: false },
    );
  }

  return result.map((item, index) => {
    const text = item?.translations?.[0]?.text;
    if (typeof text !== "string") {
      throw attachRequestErrorMeta(new Error(`Microsoft Translator 缺少第 ${index + 1} 条译文`), {
        provider: "Microsoft Translator",
        kind: "parse",
        isRetryable: false,
      });
    }
    return text;
  });
}

async function getMicrosoftToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }

  const response = await fetch(MICROSOFT_AUTH_URL).catch((error) => {
    throw attachRequestErrorMeta(new Error(`Microsoft Translator token 网络错误: ${(error as Error).message}`), {
      provider: "Microsoft Translator token",
      kind: "network",
      isRetryable: true,
    });
  });

  if (!response.ok) {
    throw await createHttpRequestError("Microsoft Translator token", response);
  }

  const token = (await response.text()).trim();
  if (!token) {
    throw attachRequestErrorMeta(new Error("Microsoft Translator token 为空"), {
      provider: "Microsoft Translator token",
      kind: "parse",
      isRetryable: false,
    });
  }

  cachedToken = {
    value: token,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  };
  return token;
}
