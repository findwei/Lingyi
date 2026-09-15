export interface RequestErrorMeta {
  provider?: string;
  statusCode?: number;
  isRetryable?: boolean;
  kind?: "http" | "network" | "timeout" | "parse" | "config" | "rate-limit";
  retryAfterMs?: number;
  responseHeaders?: Record<string, string>;
  responseBody?: string;
}

export type RequestError = Error & RequestErrorMeta;

export const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 60_000;

const RATE_LIMIT_PATTERNS = [
  /free-models-per-(min|day)/i,
  /rate[\s_-]*limit/i,
  /too many requests/i,
  /\b429\b/i,
  /quota exceeded/i,
];

/** 给请求错误附加重试策略元信息，供 RequestQueue 判断是否重试。 */
export function attachRequestErrorMeta<T extends Error>(error: T, meta: RequestErrorMeta): T & RequestErrorMeta {
  return Object.assign(error, meta);
}

/** 构造带 HTTP 状态码的 provider 请求错误。 */
export async function createHttpRequestError(provider: string, response: Response): Promise<RequestError> {
  const errorText = await response.text().catch(() => "");
  const suffix = errorText ? ` - ${errorText}` : "";
  const responseHeaders = Object.fromEntries(response.headers.entries());
  const isRateLimited = response.status === 429;
  return attachRequestErrorMeta(
    new Error(`${provider} 请求失败: ${response.status} ${response.statusText}${suffix}`),
    {
      provider,
      statusCode: response.status,
      kind: isRateLimited ? "rate-limit" : "http",
      isRetryable: isRetryableStatusCode(response.status),
      retryAfterMs: isRateLimited ? getRetryAfterMs({ responseHeaders }) : undefined,
      responseHeaders,
      responseBody: errorText || undefined,
    },
  );
}

/** 判断错误是否由服务端限流触发，包括 AI SDK 的响应体和错误文本。 */
export function isRateLimitError(error: unknown): boolean {
  const kind = toRecord(error)?.kind;
  if (kind === "rate-limit") return true;

  const statusCode = getNumericField(error, "statusCode");
  if (statusCode === 429) return true;

  const errorText = collectErrorText(error).toLowerCase();
  return RATE_LIMIT_PATTERNS.some(pattern => pattern.test(errorText));
}

/** 读取服务端建议的等待时长；没有响应头时使用保守的一分钟冷却。 */
export function getRetryAfterMs(
  error: unknown,
  fallbackMs = DEFAULT_RATE_LIMIT_COOLDOWN_MS,
): number {
  const attachedDelay = getNumericField(error, "retryAfterMs");
  if (attachedDelay != null && attachedDelay >= 0) return attachedDelay;

  const headers = getResponseHeaders(error);
  if (!headers) return fallbackMs;

  const retryAfterMs = findHeader(headers, "retry-after-ms");
  const milliseconds = retryAfterMs == null ? null : Number(retryAfterMs);
  if (milliseconds != null && Number.isFinite(milliseconds) && milliseconds >= 0) {
    return milliseconds;
  }

  const retryAfter = findHeader(headers, "retry-after");
  if (retryAfter != null) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;

    const timestamp = Date.parse(retryAfter);
    if (!Number.isNaN(timestamp)) return Math.max(0, timestamp - Date.now());
  }

  const reset = findHeader(headers, "x-ratelimit-reset");
  return reset == null ? fallbackMs : parseRateLimitReset(reset, fallbackMs);
}

/** 将限流错误转换成页面可直接展示的操作提示。 */
export function toUserFacingRequestError(error: unknown, provider?: string): RequestError {
  if (!isRateLimitError(error)) return toRequestError(error);

  const retryAfterMs = getRetryAfterMs(error);
  const waitSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  const serviceName = provider === "openrouter" ? "OpenRouter 免费模型" : "当前翻译服务";
  const nextStep = provider === "openrouter"
    ? "也可以在设置 → 模型与引擎中切换其他 :free/付费模型（免费模型不保证绕过账户额度），或配置其他 Provider"
    : "也可以稍后重试，或在设置中更换 Provider";
  const message = `${serviceName}已达到请求频率限制，请等待约 ${waitSeconds} 秒后重试；${nextStep}。`;

  return attachRequestErrorMeta(new Error(message), {
    provider,
    statusCode: getNumericField(error, "statusCode"),
    kind: "rate-limit",
    isRetryable: true,
    retryAfterMs,
  });
}

/** 判断错误是否值得重试，避免 400/401/响应格式错误等无意义重试。 */
export function isRetryableRequestError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  if (isRateLimitError(error)) return true;

  const requestError = error as RequestError;
  if (typeof requestError.isRetryable === "boolean") return requestError.isRetryable;
  if (typeof requestError.statusCode === "number") return isRetryableStatusCode(requestError.statusCode);

  const message = requestError.message.toLowerCase();
  return message.includes("network") || message.includes("timeout") || message.includes("timed out");
}

function isRetryableStatusCode(statusCode: number): boolean {
  return statusCode === 408 || statusCode === 429 || statusCode >= 500;
}

function toRequestError(error: unknown): RequestError {
  return error instanceof Error ? error as RequestError : new Error(String(error));
}

function getNumericField(error: unknown, fieldName: string): number | undefined {
  const record = toRecord(error);
  const value = record?.[fieldName];
  return typeof value === "number" ? value : undefined;
}

function getResponseHeaders(error: unknown, depth = 0): Record<string, string> | undefined {
  if (depth > 2) return undefined;
  const record = toRecord(error);
  if (!record) return undefined;

  const directHeaders = toHeaders(record.responseHeaders);
  if (directHeaders) return directHeaders;

  const dataHeaders = toRecord(toRecord(record.data)?.metadata)?.headers;
  const nestedHeaders = toHeaders(dataHeaders);
  if (nestedHeaders) return nestedHeaders;

  return getResponseHeaders(record?.cause, depth + 1);
}

function findHeader(headers: Record<string, string>, name: string): string | undefined {
  const entry = Object.entries(headers).find(([key]) => key.toLowerCase() === name);
  return entry?.[1];
}

function collectErrorText(error: unknown, depth = 0): string {
  if (depth > 2) return "";
  if (typeof error === "string") return error;

  const record = toRecord(error);
  if (!record) return "";

  const values = [record.message, record.responseBody, record.data]
    .filter(value => typeof value === "string")
    .map(value => String(value));
  const causeText = collectErrorText(record.cause, depth + 1);
  return [...values, causeText].filter(Boolean).join(" ");
}

function toRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" ? value as Record<string, unknown> : undefined;
}

function toHeaders(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object") return undefined;
  return Object.fromEntries(
    Object.entries(value).filter(([, headerValue]) => typeof headerValue === "string"),
  );
}

function parseRateLimitReset(value: string, fallbackMs: number): number {
  const parsedDate = Date.parse(value);
  if (!Number.isNaN(parsedDate)) return Math.max(0, parsedDate - Date.now());

  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue < 0) return fallbackMs;

  const resetAt = numericValue >= 1_000_000_000_000
    ? numericValue
    : numericValue >= 1_000_000_000
      ? numericValue * 1000
      : Date.now() + numericValue * 1000;
  return Math.max(0, resetAt - Date.now());
}
