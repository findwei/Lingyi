import { beforeEach, describe, expect, it, vi } from "vitest";
import { microsoftTranslate, microsoftTranslateBatch, resetMicrosoftTokenCache } from "./microsoft";

describe("microsoftTranslate", () => {
  beforeEach(() => {
    resetMicrosoftTokenCache();
    vi.restoreAllMocks();
  });

  it("test_microsoft_batch_sends_array_body_and_preserves_order", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("token-1", { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { translations: [{ text: "苹果" }] },
        { translations: [{ text: "香蕉" }] },
      ]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await microsoftTranslateBatch(["Apple", "Banana"], { sourceCode: "eng", targetCode: "cmn" });

    expect(result).toEqual(["苹果", "香蕉"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, options] = fetchMock.mock.calls[1];
    expect(JSON.parse((options as RequestInit).body as string)).toEqual([{ Text: "Apple" }, { Text: "Banana" }]);
  });

  it("test_microsoft_single_wraps_batch", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("token-2", { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ translations: [{ text: "你好" }] }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(microsoftTranslate("Hello", { sourceCode: "eng", targetCode: "cmn" })).resolves.toBe("你好");
  });
});
