import { GoogleGenAI } from "@google/genai";
import { ExtractedDocumentSchema, type ExtractedDocument } from "../schemas";
import type { DocumentExtractor } from "./types";

const EXTRACTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    docType: { type: "string", enum: ["receipt", "invoice"] },
    vendorName: { type: ["string", "null"] },
    invoiceNumber: { type: ["string", "null"] },
    issueDate: { type: ["string", "null"], description: "YYYY-MM-DD format" },
    currency: { type: "string", description: "3-letter ISO 4217 currency code" },
    subtotal: { type: "string", description: "Decimal string e.g. 40.00" },
    taxAmount: { type: "string", description: "Decimal string e.g. 3.20" },
    tipAmount: { type: "string", description: "Decimal string e.g. 0.00" },
    discountAmount: { type: "string", description: "Decimal string e.g. 0.00" },
    totalAmount: { type: ["string", "null"], description: "Decimal string e.g. 43.20" },
    paymentMethod: {
      type: ["string", "null"],
      description: "cash, debit_card, credit_card, bank_transfer, or null",
    },
    suggestedAccountCode: {
      type: "string",
      description: "One of 5100, 5200, 5300, 5400, 5500, 5600, 5900",
    },
    confidenceScore: { type: "number", minimum: 0, maximum: 1 },
    lineItems: {
      type: "array",
      items: {
        type: "object",
        properties: {
          description: { type: "string" },
          quantity: { type: "string" },
          unitPrice: { type: "string" },
          lineTotal: { type: "string" },
        },
        required: ["description", "quantity", "unitPrice", "lineTotal"],
      },
    },
  },
  required: [
    "docType",
    "vendorName",
    "issueDate",
    "currency",
    "subtotal",
    "taxAmount",
    "tipAmount",
    "discountAmount",
    "totalAmount",
    "suggestedAccountCode",
    "confidenceScore",
    "lineItems",
  ],
};

const PROMPT = `Extract all accounting fields from this receipt or invoice into strict JSON.
Rules:
- Format all monetary amounts as exact decimal strings with 2 decimal places (e.g. "42.50").
- Format issueDate as YYYY-MM-DD if visible, otherwise null.
- Use 3-letter ISO currency code (USD, EUR, GBP, INR, etc.).
- Map suggestedAccountCode to: 5100 (Meals), 5200 (Travel), 5300 (Software/SaaS), 5400 (Office Supplies), 5500 (Utilities), 5600 (Equipment), or 5900 (Misc).
- Set confidenceScore between 0.0 and 1.0 reflecting legibility and completeness.`;

export class GeminiExtractor implements DocumentExtractor {
  readonly providerName = "gemini" as const;
  private client: GoogleGenAI;

  constructor(apiKey: string) {
    if (!apiKey.trim()) {
      throw new Error("GEMINI_API_KEY is required when using GeminiExtractor");
    }
    this.client = new GoogleGenAI({ apiKey });
  }

  async extract({
    buffer,
    mimeType,
  }: {
    buffer: Buffer;
    mimeType: string;
    filename: string;
  }): Promise<ExtractedDocument> {
    const base64Data = buffer.toString("base64");
    const mediaBlock =
      mimeType === "application/pdf"
        ? { type: "document" as const, data: base64Data, mime_type: mimeType }
        : { type: "image" as const, data: base64Data, mime_type: mimeType };

    const interaction = await this.client.interactions.create({
      model: "gemini-helium",
      input: [mediaBlock, { type: "text", text: PROMPT }],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: EXTRACTION_JSON_SCHEMA,
      },
    });

    const rawText = interaction.output_text;
    if (!rawText) {
      throw new Error("Gemini returned an empty extraction response");
    }

    return ExtractedDocumentSchema.parse(JSON.parse(rawText));
  }
}
