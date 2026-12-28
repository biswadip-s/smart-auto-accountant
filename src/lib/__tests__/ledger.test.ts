import { describe, expect, it } from "vitest";
import { isFuzzyDuplicateCandidate } from "@/lib/dedupe";
import { buildBalancedJournalLines, resolveCreditAccountCode } from "@/lib/ledger";
import { escapeCsvCell } from "@/lib/csv";

describe("isFuzzyDuplicateCandidate", () => {
  it("matches similar vendor names with same date and total", () => {
    expect(
      isFuzzyDuplicateCandidate(
        { vendorName: "Starbucks Coffee #104", issueDate: "2026-12-10", totalAmount: "12.50", invoiceNumber: null },
        { vendorName: "STARBUCKS COFFEE", issueDate: "2026-12-10", totalAmount: "12.50", invoiceNumber: null }
      )
    ).toBe(true);
  });

  it("matches same vendor and invoice number even if date differs", () => {
    expect(
      isFuzzyDuplicateCandidate(
        { vendorName: "Vercel Inc.", issueDate: "2026-12-02", totalAmount: "43.20", invoiceNumber: "INV-8841" },
        { vendorName: "Vercel", issueDate: "2026-12-03", totalAmount: "43.20", invoiceNumber: "INV-8841" }
      )
    ).toBe(true);
  });

  it("does not match different totals and different invoice numbers", () => {
    expect(
      isFuzzyDuplicateCandidate(
        { vendorName: "Vercel Inc.", issueDate: "2026-12-02", totalAmount: "43.20", invoiceNumber: "INV-1" },
        { vendorName: "Vercel Inc.", issueDate: "2026-12-02", totalAmount: "99.00", invoiceNumber: "INV-2" }
      )
    ).toBe(false);
  });
});

describe("ledger helpers", () => {
  it("maps payment method to credit account code", () => {
    expect(resolveCreditAccountCode("receipt", "credit_card")).toBe("2100");
    expect(resolveCreditAccountCode("receipt", "cash")).toBe("1000");
    expect(resolveCreditAccountCode("invoice", null)).toBe("2000");
  });

  it("builds balanced debit/credit journal lines including tax", () => {
    const lines = buildBalancedJournalLines({
      expenseAccountId: "acc-exp",
      taxAccountId: "acc-tax",
      creditAccountId: "acc-credit",
      subtotal: "100.00",
      taxAmount: "8.00",
      tipAmount: "0.00",
      discountAmount: "0.00",
      totalAmount: "108.00",
    });

    expect(lines).toEqual([
      { accountId: "acc-exp", debit: "100.00", credit: "0.00" },
      { accountId: "acc-tax", debit: "8.00", credit: "0.00" },
      { accountId: "acc-credit", debit: "0.00", credit: "108.00" },
    ]);
  });

  it("throws if debits and credits do not balance", () => {
    expect(() =>
      buildBalancedJournalLines({
        expenseAccountId: "acc-exp",
        taxAccountId: "acc-tax",
        creditAccountId: "acc-credit",
        subtotal: "100.00",
        taxAmount: "8.00",
        tipAmount: "0.00",
        discountAmount: "0.00",
        totalAmount: "110.00",
      })
    ).toThrow(/balance/i);
  });
});

describe("escapeCsvCell", () => {
  it("neutralizes spreadsheet formula prefixes", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("\"'=CMD('calc')\"");
    expect(escapeCsvCell("+123")).toBe("\"'+123\"");
    expect(escapeCsvCell("Acme, Inc.")).toBe("\"Acme, Inc.\"");
  });
});
