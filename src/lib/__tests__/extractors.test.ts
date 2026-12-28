import { describe, expect, it } from "vitest";
import { getExtractor } from "@/lib/extractors";

describe("getExtractor", () => {
  it("uses mock in auto mode when GEMINI_API_KEY is empty", () => {
    const ext = getExtractor({ EXTRACTOR_PROVIDER: "auto", GEMINI_API_KEY: "" } as unknown as NodeJS.ProcessEnv);
    expect(ext.providerName).toBe("mock");
  });

  it("uses gemini in auto mode when GEMINI_API_KEY is provided", () => {
    const ext = getExtractor({ EXTRACTOR_PROVIDER: "auto", GEMINI_API_KEY: "test-key" } as unknown as NodeJS.ProcessEnv);
    expect(ext.providerName).toBe("gemini");
  });

  it("throws when gemini mode is forced without GEMINI_API_KEY", () => {
    expect(() =>
      getExtractor({ EXTRACTOR_PROVIDER: "gemini", GEMINI_API_KEY: "" } as unknown as NodeJS.ProcessEnv)
    ).toThrow(/GEMINI_API_KEY/);
  });
});
