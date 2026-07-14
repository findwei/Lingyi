import { beforeEach, describe, expect, it, vi } from "vitest";
import { googleTranslate } from "./google";

describe("googleTranslate", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("test_google_legacy_success_concatenates_segments", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([[ ["你好", "Hello"], ["世界", "World"] ], null, "en"]), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await googleTranslate("Hello World", { sourceCode: "eng", targetCode: "cmn" });

    expect(result).toBe("你好世界");
    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.hostname).toBe("translate.googleapis.com");
    expect(url.searchParams.get("client")).toBe("gtx");
    expect(url.searchParams.get("sl")).toBe("en");
    expect(url.searchParams.get("tl")).toBe("zh-CN");
  });

  it("test_google_legacy_retryable_failure_falls_back_to_translate_html", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("rate limited", { status: 429, statusText: "Too Many Requests" }))
      .mockResolvedValueOnce(new Response(JSON.stringify([["fallback result"]]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await googleTranslate("Hello", { sourceCode: "auto", targetCode: "cmn" });

    expect(result).toBe("fallback result");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("https://translate-pa.googleapis.com/v1/translateHtml");
  });
});
