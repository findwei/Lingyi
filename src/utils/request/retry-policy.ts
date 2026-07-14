export interface RequestErrorMeta {
  provider?: string;
  statusCode?: number;
  isRetryable?: boolean;
  kind?: "http" | "network" | "timeout" | "parse" | "config";
}

export type RequestError = Error & RequestErrorMeta;

/** 给请求错误附加重试策略元信息，供 RequestQueue 判断是否重试。 */
export function attachRequestErrorMeta<T extends Error>(error: T, meta: RequestErrorMeta): T & RequestErrorMeta {
  return Object.assign(error, meta);
}

/** 构造带 HTTP 状态码的 provider 请求错误。 */
export async function createHttpRequestError(provider: string, response: Response): Promise<RequestError> {
  const errorText = await response.text().catch(() => "");
  const suffix = errorText ? ` - ${errorText}` : "";
  return attachRequestErrorMeta(
    new Error(`${provider} 请求失败: ${response.status} ${response.statusText}${suffix}`),
    {
      provider,
      statusCode: response.status,
      kind: "http",
      isRetryable: isRetryableStatusCode(response.status),
    },
  );
}

/** 判断错误是否值得重试，避免 400/401/响应格式错误等无意义重试。 */
export function isRetryableRequestError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  const requestError = error as RequestError;
  if (typeof requestError.isRetryable === "boolean") return requestError.isRetryable;
  if (typeof requestError.statusCode === "number") return isRetryableStatusCode(requestError.statusCode);

  const message = requestError.message.toLowerCase();
  return message.includes("network") || message.includes("timeout") || message.includes("timed out");
}

function isRetryableStatusCode(statusCode: number): boolean {
  return statusCode === 408 || statusCode === 429 || statusCode >= 500;
}
