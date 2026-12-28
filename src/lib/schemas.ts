import { z } from "zod";

export const ExtractedLineItemSchema = z.object({
  description: z.string().min(1),
  quantity: z.string().default("1"),
  unitPrice: z.string().default("0.00"),
  lineTotal: z.string().default("0.00"),
});

export const ExtractedDocumentSchema = z.object({
  docType: z.enum(["receipt", "invoice"]).default("receipt"),
  vendorName: z.string().nullable(),
  invoiceNumber: z.string().nullable().optional(),
  issueDate: z.string().nullable(),
  currency: z.string().default("USD"),
  subtotal: z.string().default("0.00"),
  taxAmount: z.string().default("0.00"),
  tipAmount: z.string().default("0.00"),
  discountAmount: z.string().default("0.00"),
  totalAmount: z.string().nullable(),
  paymentMethod: z.string().nullable().optional(),
  suggestedAccountCode: z.string().default("5900"),
  confidenceScore: z.number().min(0).max(1).default(0.95),
  lineItems: z.array(ExtractedLineItemSchema).default([]),
});

export type ExtractedLineItem = z.infer<typeof ExtractedLineItemSchema>;
export type ExtractedDocument = z.infer<typeof ExtractedDocumentSchema>;

export interface ValidationIssueDraft {
  code: string;
  severity: "warning" | "error";
  message: string;
}
