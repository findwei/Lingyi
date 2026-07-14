import type { ProviderConfig } from "@/types/config/provider";
import { attachRequestErrorMeta, createHttpRequestError } from "@/utils/request/retry-policy";
import { toDeepLXLangCode } from "./language-map";

const DEFAULT_DEEPLX_BASE_URL = "https://api.deeplx.org/{{apiKey}}/translate";
const API_KEY_PLACEHOLDER_RE = /\{\{apiKey\}\}/g;

type DeepLXProviderConfig = Extract<ProviderConfig, { provider: "deeplx" }>;

/** DeepLX 翻译接口，支持自托管或第三方 DeepLX 服务。 */
export async function deeplxTranslate(
  sourceText: string,
  langConfig: { sourceCode: string; targetCode: string },
  providerConfig: DeepLXProviderConfig,
): Promise<string> {
  const baseURL = providerConfig.baseURL || DEFAULT_DEEPLX_BASE_URL;
  const url = buildDeepLXUrl(baseURL, providerConfig.apiKey);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: sourceText,
      source_lang: formatDeepLXLang(toDeepLXLangCode(langConfig.sourceCode, "source")),
      target_lang: formatDeepLXLang(toDeepLXLangCode(langConfig.targetCode, "target")),
    }),
  }).catch((error) => {
    throw attachRequestErrorMeta(new Error(`DeepLX 网络错误: ${(error as Error).message}`), {
      provider: "DeepLX",
      kind: "network",
      isRetryable: true,
    });
  });

  if (!response.ok) {
    throw await createHttpRequestError("DeepLX", response);
  }

  const result = await response.json();
  if (typeof result?.data !== "string") {
    throw attachRequestErrorMeta(new Error("DeepLX 返回格式异常"), {
      provider: "DeepLX",
      kind: "parse",
      isRetryable: false,
    });
  }

  return result.data;
}

export function buildDeepLXUrl(baseURL: string, apiKey?: string): string {
  if (!baseURL.includes("{{apiKey}}")) return baseURL;

  const normalizedApiKey = apiKey?.trim();
  if (!normalizedApiKey) {
    throw attachRequestErrorMeta(new Error("DeepLX URL 包含 {{apiKey}}，需要配置 API Key"), {
      provider: "DeepLX",
      kind: "config",
      isRetryable: false,
    });
  }

  return baseURL.replace(API_KEY_PLACEHOLDER_RE, normalizedApiKey);
}

function formatDeepLXLang(code: string): string {
  if (code === "auto") return "auto";
  const upper = code.toUpperCase();
  if (upper === "ZH-CN") return "ZH";
  if (upper === "ZH-TW") return "ZH-HANT";
  return upper;
}
