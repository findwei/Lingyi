import { describe, expect, it } from "vitest";
import { toGoogleLangCode, toMicrosoftLangCode } from "./language-map";

describe("language-map", () => {
  it("test_common_codes_maps_to_provider_codes", () => {
    expect(toGoogleLangCode("cmn", "target")).toBe("zh-CN");
    expect(toMicrosoftLangCode("cmn", "target")).toBe("zh-Hans");
    expect(toGoogleLangCode("eng", "target")).toBe("en");
    expect(toMicrosoftLangCode("jpn", "target")).toBe("ja");
  });

  it("test_auto_source_is_allowed_but_target_rejected", () => {
    expect(toGoogleLangCode("auto", "source")).toBe("auto");
    expect(() => toGoogleLangCode("auto", "target")).toThrow("目标语言不能使用自动检测");
  });
});
