import { describe, expect, it } from "vitest";
import {
  getRetryAfterMs,
  isRateLimitError,
  isRetryableRequestError,
  toUserFacingRequestError,
} from "./retry-policy";

describe("retry-policy", () => {
  it("test_freeModelPerMinuteRateLimit_isDetectedAsRetryable", () => {
    const error = Object.assign(new Error("Rate limit exceeded: free-models-per-min."), {
      isRetryable: false,
    });

    expect(isRateLimitError(error)).toBe(true);
    expect(isRetryableRequestError(error)).toBe(true);
  });

  it("test_retryAfterHeader_isConvertedToMilliseconds", () => {
    const error = Object.assign(new Error("Too many requests"), {
      responseHeaders: { "retry-after": "12" },
    });

    expect(getRetryAfterMs(error)).toBe(12_000);
  });

  it("test_rateLimitResetHeader_isConvertedToRemainingMilliseconds", () => {
    const resetAt = Date.now() + 12_000;
    const error = Object.assign(new Error("Too many requests"), {
      responseHeaders: { "x-ratelimit-reset": String(resetAt) },
    });

    expect(getRetryAfterMs(error)).toBeGreaterThanOrEqual(11_000);
    expect(getRetryAfterMs(error)).toBeLessThanOrEqual(12_000);
  });

  it("test_openRouterRateLimit_isConvertedToActionableChineseError", () => {
    const error = Object.assign(new Error("Rate limit exceeded: free-models-per-min."), {
      statusCode: 429,
      responseHeaders: { "retry-after": "12" },
    });

    const userFacingError = toUserFacingRequestError(error, "openrouter");

    expect(userFacingError.message).toContain("OpenRouter 免费模型");
    expect(userFacingError.message).toContain("12 秒");
    expect(userFacingError.message).toContain(":free");
    expect(userFacingError.kind).toBe("rate-limit");
    expect(userFacingError.retryAfterMs).toBe(12_000);
  });
});
