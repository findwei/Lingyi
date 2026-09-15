import { describe, expect, it } from "vitest";
import { getTranslatePrompt } from "./translate";

describe("translation prompt", () => {
  it("test_getTranslatePrompt_batchInput_requiresStableItemTags", async () => {
    const { systemPrompt } = await getTranslatePrompt(
      "cmn",
      "<lingyi-translation-item-0>Translate me</lingyi-translation-item-0>",
    );

    expect(systemPrompt).toContain("Preserve every opening and closing tag exactly");
    expect(systemPrompt).toContain("one translated item for each input tag");
  });
});
