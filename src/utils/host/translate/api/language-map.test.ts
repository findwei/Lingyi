import { describe, expect, it } from "vitest";
import { toDeepLXLangCode } from "./language-map";

describe("language-map", () => {
  it("test_common_codes_maps_to_deeplx_codes", () => {
    expect(toDeepLXLangCode("cmn", "target")).toBe("zh-CN");
    expect(toDeepLXLangCode("eng", "target")).toBe("en");
    expect(toDeepLXLangCode("jpn", "target")).toBe("ja");
  });

  it("test_auto_source_is_allowed_but_target_rejected", () => {
    expect(toDeepLXLangCode("auto", "source")).toBe("auto");
    expect(() => toDeepLXLangCode("auto", "target")).toThrow("目标语言不能使用自动检测");
  });
});
