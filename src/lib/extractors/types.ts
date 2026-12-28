import type { ExtractedDocument } from "../schemas";

export interface DocumentExtractor {
  readonly providerName: "mock" | "gemini";
  extract(input: {
    buffer: Buffer;
    mimeType: string;
    filename: string;
  }): Promise<ExtractedDocument>;
}
