import { describe, expect, it } from "vitest";
import { canAutoApprove, validateExtraction } from "@/lib/validator";
import { safeResolveStoragePath } from "@/lib/storage";
import type { ExtractedDocument } from "@/lib/schemas";

function makeDoc(overrides: Partial<ExtractedDocument> = {}): ExtractedDocument {
  return {
    docType: "receipt",
    vendorName: "Blue Bottle Coffee",
    invoiceNumber: "RCP-100",
    issueDate: "2026-12-10",
    currency: "USD",
    subtotal: "10.00",
    taxAmount: "0.80",
    tipAmount: "1.20",
    discountAmount: "0.00",
    totalAmount: "12.00",
    paymentMethod: "credit_card",
    suggestedAccountCode: "5100",
    confidenceScore: 0.96,
    lineItems: [
      { description: "Latte", quantity: "2", unitPrice: "5.00", lineTotal: "10.00" },
    ],
    ...overrides,
  };
}

describe("validateExtraction", () => {
  it("passes cleanly when math reconciles and confidence is high", () => {
    const issues = validateExtraction(makeDoc());
    expect(issues).toEqual([]);
    expect(canAutoApprove(issues)).toBe(true);
  });

  it("allows 0.02 rounding tolerance and handles 0.10 + 0.20 without float drift", () => {
    const issues = validateExtraction(
      makeDoc({
        subtotal: "0.10",
        taxAmount: "0.20",
        tipAmount: "0.00",
        totalAmount: "0.32",
        lineItems: [{ description: "Item", quantity: "1", unitPrice: "0.10", lineTotal: "0.10" }],
      })
    );
    expect(issues).toEqual([]);
  });

  it("flags MATH_MISMATCH when total differs by 0.03 or more", () => {
    const issues = validateExtraction(makeDoc({ totalAmount: "12.03" }));
    expect(issues.some((i) => i.code === "MATH_MISMATCH" && i.severity === "error")).toBe(true);
    expect(canAutoApprove(issues)).toBe(false);
  });

  it("flags LINE_ITEM_MISMATCH when quantity * unitPrice != lineTotal", () => {
    const issues = validateExtraction(
      makeDoc({
        lineItems: [{ description: "Coffee", quantity: "2", unitPrice: "5.00", lineTotal: "9.00" }],
      })
    );
    expect(issues.some((i) => i.code === "LINE_ITEM_MISMATCH")).toBe(true);
    expect(canAutoApprove(issues)).toBe(false);
  });

  it("flags UNKNOWN_CURRENCY for invalid ISO codes", () => {
    const issues = validateExtraction(makeDoc({ currency: "XYZ" }));
    expect(issues.some((i) => i.code === "UNKNOWN_CURRENCY")).toBe(true);
    expect(canAutoApprove(issues)).toBe(false);
  });

  it("flags LOW_CONFIDENCE when below threshold", () => {
    const issues = validateExtraction(makeDoc({ confidenceScore: 0.78 }), 0.9);
    expect(issues.some((i) => i.code === "LOW_CONFIDENCE" && i.severity === "warning")).toBe(true);
    expect(canAutoApprove(issues)).toBe(false);
  });
});

describe("safeResolveStoragePath", () => {
  it("blocks path traversal outside storage root", () => {
    expect(() => safeResolveStoragePath("./storage/uploads", "../../etc/passwd")).toThrow();
  });
});
