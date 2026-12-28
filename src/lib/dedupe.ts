import Decimal from "decimal.js";
import { distance } from "fastest-levenshtein";
import { normalizeVendorName } from "./validator";
import { prisma } from "./db";

export interface InvoiceFingerprint {
  vendorName: string | null | undefined;
  issueDate: string | null | undefined;
  totalAmount: string | null | undefined;
  invoiceNumber: string | null | undefined;
}

function vendorSimilarity(a: string, b: string): number {
  const na = normalizeVendorName(a);
  const nb = normalizeVendorName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const maxLen = Math.max(na.length, nb.length);
  return 1 - distance(na, nb) / maxLen;
}

export function isFuzzyDuplicateCandidate(
  a: InvoiceFingerprint,
  b: InvoiceFingerprint
): boolean {
  if (!a.vendorName || !b.vendorName) return false;
  const sim = vendorSimilarity(a.vendorName, b.vendorName);
  if (sim < 0.8) return false;

  if (
    a.invoiceNumber &&
    b.invoiceNumber &&
    a.invoiceNumber.trim().toLowerCase() === b.invoiceNumber.trim().toLowerCase()
  ) {
    return true;
  }

  if (a.issueDate && b.issueDate && a.totalAmount && b.totalAmount) {
    const sameDate = a.issueDate.slice(0, 10) === b.issueDate.slice(0, 10);
    const sameTotal = new Decimal(a.totalAmount).equals(new Decimal(b.totalAmount));
    if (sameDate && sameTotal) return true;
  }

  return false;
}

export async function findFuzzyDuplicateInvoices(
  candidate: InvoiceFingerprint,
  excludeInvoiceId?: string
) {
  if (!candidate.vendorName) return [];

  const existing = await prisma.invoice.findMany({
    where: excludeInvoiceId ? { id: { not: excludeInvoiceId } } : undefined,
    select: {
      id: true,
      documentId: true,
      vendorNameRaw: true,
      issueDate: true,
      totalAmount: true,
      invoiceNumber: true,
    },
    take: 200,
    orderBy: { createdAt: "desc" },
  });

  return existing.filter((inv) =>
    isFuzzyDuplicateCandidate(candidate, {
      vendorName: inv.vendorNameRaw,
      issueDate: inv.issueDate ? inv.issueDate.toISOString().slice(0, 10) : null,
      totalAmount: inv.totalAmount.toString(),
      invoiceNumber: inv.invoiceNumber,
    })
  );
}
