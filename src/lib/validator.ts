import Decimal from "decimal.js";
import type { ExtractedDocument, ValidationIssueDraft } from "./schemas";

const VALID_CURRENCIES = new Set([
  "USD", "EUR", "GBP", "INR", "CAD", "AUD", "JPY", "SGD", "CHF", "AED",
]);

const ROUNDING_TOLERANCE = new Decimal("0.02");

function toDecimal(value: string | null | undefined): Decimal | null {
  if (value === null || value === undefined || value.trim() === "") return null;
  try {
    return new Decimal(value);
  } catch {
    return null;
  }
}

export function normalizeVendorName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/#\d+/g, "")
    .replace(/\b(inc|llc|ltd|gmbh|corp|co)\b\.?/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateExtraction(
  doc: ExtractedDocument,
  confidenceThreshold = 0.9
): ValidationIssueDraft[] {
  const issues: ValidationIssueDraft[] = [];

  if (!doc.vendorName?.trim()) {
    issues.push({
      code: "MISSING_FIELD",
      severity: "error",
      message: "Vendor name could not be identified.",
    });
  }

  if (!doc.issueDate?.trim()) {
    issues.push({
      code: "MISSING_FIELD",
      severity: "error",
      message: "Issue date is missing.",
    });
  }

  const currency = doc.currency?.toUpperCase().trim() || "";
  if (!VALID_CURRENCIES.has(currency)) {
    issues.push({
      code: "UNKNOWN_CURRENCY",
      severity: "error",
      message: `Unrecognized ISO currency code "${doc.currency}".`,
    });
  }

  const total = toDecimal(doc.totalAmount);
  if (total === null) {
    issues.push({
      code: "MISSING_FIELD",
      severity: "error",
      message: "Total amount is missing or unreadable.",
    });
  } else if (total.isNegative()) {
    issues.push({
      code: "NEGATIVE_AMOUNT",
      severity: "error",
      message: `Total amount (${total.toFixed(2)}) cannot be negative.`,
    });
  }

  const subtotal = toDecimal(doc.subtotal) ?? new Decimal(0);
  const tax = toDecimal(doc.taxAmount) ?? new Decimal(0);
  const tip = toDecimal(doc.tipAmount) ?? new Decimal(0);
  const discount = toDecimal(doc.discountAmount) ?? new Decimal(0);

  if (total !== null) {
    const expected = subtotal.plus(tax).plus(tip).minus(discount);
    const diff = expected.minus(total).abs();
    if (diff.greaterThan(ROUNDING_TOLERANCE)) {
      issues.push({
        code: "MATH_MISMATCH",
        severity: "error",
        message: `Subtotal (${subtotal.toFixed(2)}) + Tax (${tax.toFixed(2)}) + Tip (${tip.toFixed(2)}) - Discount (${discount.toFixed(2)}) = ${expected.toFixed(2)}, but total is ${total.toFixed(2)} (diff ${diff.toFixed(2)}).`,
      });
    }
  }

  for (const item of doc.lineItems) {
    const qty = toDecimal(item.quantity);
    const unit = toDecimal(item.unitPrice);
    const lineTotal = toDecimal(item.lineTotal);
    if (qty && unit && lineTotal) {
      const diff = qty.times(unit).minus(lineTotal).abs();
      if (diff.greaterThan(ROUNDING_TOLERANCE)) {
        issues.push({
          code: "LINE_ITEM_MISMATCH",
          severity: "error",
          message: `Line item "${item.description}": ${qty.toString()} × ${unit.toFixed(2)} != ${lineTotal.toFixed(2)}.`,
        });
      }
    }
  }

  if (doc.confidenceScore < confidenceThreshold) {
    issues.push({
      code: "LOW_CONFIDENCE",
      severity: "warning",
      message: `Extraction confidence ${doc.confidenceScore.toFixed(2)} is below threshold ${confidenceThreshold.toFixed(2)}.`,
    });
  }

  return issues;
}

export function canAutoApprove(issues: ValidationIssueDraft[]): boolean {
  return issues.length === 0;
}
