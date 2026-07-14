import { createHttpRequestError, attachRequestErrorMeta, isRetryableRequestError } from "@/utils/request/retry-policy";
import { toGoogleLangCode } from "./language-map";
import {
  GOOGLE_TRANSLATE_HTML_URL,
  GOOGLE_TRANSLATE_HTML_API_KEY,
  GOOGLE_TRANSLATE_HTML_CLIENT,
} from "@/utils/constants/free-engines";

/**
 * Google 网页翻译接口。
 *
 * 默认优先使用无需认证的 Legacy 接口；当 Legacy 出现可重试的网络、限流或服务端错误时，
 * 再 fallback 到 Web Widget translateHtml 接口。后者使用公开客户端 Key，不是用户 API Key。
 */
export async function googleTranslate(
  sourceText: string,
  langConfig: { sourceCode: string; targetCode: string },
  apiKey?: string,
): Promise<string> {
  const fromLang = toGoogleLangCode(langConfig.sourceCode, "source");
  const toLang = toGoogleLangCode(langConfig.targetCode, "target");

  try {
    return await googleTranslateLegacySingle(sourceText, fromLang, toLang);
  } catch (error) {
    if (isRetryableRequestError(error)) {
      return googleTranslateHtml(sourceText, fromLang, toLang, apiKey);
    }
    throw error;
  }
}

async function googleTranslateHtml(
  sourceText: string,
  fromLang: string,
  toLang: string,
  apiKey?: string,
): Promise<string> {
  const response = await fetch(GOOGLE_TRANSLATE_HTML_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json+protobuf",
      "X-Goog-API-Key": apiKey ?? GOOGLE_TRANSLATE_HTML_API_KEY,
    },
    body: JSON.stringify([[[sourceText], fromLang, toLang], GOOGLE_TRANSLATE_HTML_CLIENT]),
  }).catch((error) => {
    throw attachRequestErrorMeta(new Error(`Google Translate 网络错误: ${(error as Error).message}`), {
      provider: "Google Translate",
      kind: "network",
      isRetryable: true,
    });
  });

  if (!response.ok) {
    throw await createHttpRequestError("Google Translate", response);
  }

  const result = await response.json();
  if (!Array.isArray(result) || !Array.isArray(result[0]) || typeof result[0][0] !== "string") {
    throw attachRequestErrorMeta(new Error("Google Translate 返回格式异常"), {
      provider: "Google Translate",
      kind: "parse",
      isRetryable: false,
    });
  }

  return result[0][0];
}

async function googleTranslateLegacySingle(
  sourceText: string,
  fromLang: string,
  toLang: string,
): Promise<string> {
  const params = new URLSearchParams({
    client: "gtx",
    sl: fromLang,
    tl: toLang,
    dt: "t",
    strip: "1",
    nonced: "1",
    q: sourceText,
  });

  const response = await fetch(`https://translate.googleapis.com/translate_a/single?${params.toString()}`).catch((error) => {
    throw attachRequestErrorMeta(new Error(`Google Translate Legacy 网络错误: ${(error as Error).message}`), {
      provider: "Google Translate Legacy",
      kind: "network",
      isRetryable: true,
    });
  });

  if (!response.ok) {
    throw await createHttpRequestError("Google Translate Legacy", response);
  }

  const result = await response.json();
  if (!Array.isArray(result) || !Array.isArray(result[0])) {
    throw attachRequestErrorMeta(new Error("Google Translate Legacy 返回格式异常"), {
      provider: "Google Translate Legacy",
      kind: "parse",
      isRetryable: false,
    });
  }

  const translatedText = result[0]
    .filter(Array.isArray)
    .map((chunk: unknown[]) => chunk[0])
    .filter((chunk: unknown): chunk is string => typeof chunk === "string")
    .join("");

  if (!translatedText) {
    throw attachRequestErrorMeta(new Error("Google Translate Legacy 返回空译文"), {
      provider: "Google Translate Legacy",
      kind: "parse",
      isRetryable: false,
    });
  }

  return translatedText;
}
