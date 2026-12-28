import { extractWithMock } from "./mock";
import { GeminiExtractor } from "./gemini";
import type { DocumentExtractor } from "./types";

const mockExtractor: DocumentExtractor = {
  providerName: "mock",
  async extract({ filename }) {
    return extractWithMock(filename);
  },
};

export function getExtractor(env: NodeJS.ProcessEnv = process.env): DocumentExtractor {
  const mode = (env.EXTRACTOR_PROVIDER || "auto").toLowerCase().trim();
  const apiKey = env.GEMINI_API_KEY?.trim() || "";

  if (mode === "mock") {
    return mockExtractor;
  }

  if (mode === "gemini") {
    return new GeminiExtractor(apiKey);
  }

  if (apiKey) {
    return new GeminiExtractor(apiKey);
  }

  return mockExtractor;
}
