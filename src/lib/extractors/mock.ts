import type { ExtractedDocument } from "../schemas";

export function extractWithMock(filename: string): ExtractedDocument {
  const lower = filename.toLowerCase();

  if (lower.includes("mismatch") || lower.includes("error")) {
    return {
      docType: "receipt",
      vendorName: "Apex Hardware Supply",
      invoiceNumber: "AX-7741",
      issueDate: new Date().toISOString().slice(0, 10),
      currency: "USD",
      subtotal: "120.00",
      taxAmount: "9.60",
      tipAmount: "0.00",
      discountAmount: "0.00",
      totalAmount: "134.60",
      paymentMethod: "credit_card",
      suggestedAccountCode: "5600",
      confidenceScore: 0.85,
      lineItems: [
        { description: "Mechanical Keyboard", quantity: "1", unitPrice: "120.00", lineTotal: "120.00" },
      ],
    };
  }

  if (lower.includes("aws") || lower.includes("cloud") || lower.includes("saas")) {
    return {
      docType: "invoice",
      vendorName: "Amazon Web Services",
      invoiceNumber: `AWS-${Math.floor(10000 + Math.random() * 89999)}`,
      issueDate: new Date().toISOString().slice(0, 10),
      currency: "USD",
      subtotal: "64.00",
      taxAmount: "0.00",
      tipAmount: "0.00",
      discountAmount: "0.00",
      totalAmount: "64.00",
      paymentMethod: "credit_card",
      suggestedAccountCode: "5300",
      confidenceScore: 0.97,
      lineItems: [
        { description: "EC2 & RDS Usage", quantity: "1", unitPrice: "64.00", lineTotal: "64.00" },
      ],
    };
  }

  return {
    docType: "receipt",
    vendorName: "Corner Bistro & Cafe",
    invoiceNumber: `CB-${Math.floor(1000 + Math.random() * 8999)}`,
    issueDate: new Date().toISOString().slice(0, 10),
    currency: "USD",
    subtotal: "28.00",
    taxAmount: "2.24",
    tipAmount: "4.50",
    discountAmount: "0.00",
    totalAmount: "34.74",
    paymentMethod: "credit_card",
    suggestedAccountCode: "5100",
    confidenceScore: 0.96,
    lineItems: [
      { description: "Team Lunch Combo", quantity: "2", unitPrice: "14.00", lineTotal: "28.00" },
    ],
  };
}
