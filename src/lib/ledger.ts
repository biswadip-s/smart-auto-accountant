import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";

export interface JournalLineDraft {
  accountId: string;
  debit: string;
  credit: string;
}

export function resolveCreditAccountCode(
  docType: "receipt" | "invoice",
  paymentMethod: string | null | undefined
): string {
  const method = (paymentMethod || "").toLowerCase().trim();
  if (method === "cash" || method === "debit_card") return "1000";
  if (method === "credit_card") return "2100";
  if (docType === "invoice") return "2000";
  return "1000";
}

export function buildBalancedJournalLines(input: {
  expenseAccountId: string;
  taxAccountId: string;
  creditAccountId: string;
  subtotal: string;
  taxAmount: string;
  tipAmount: string;
  discountAmount: string;
  totalAmount: string;
}): JournalLineDraft[] {
  const subtotal = new Decimal(input.subtotal);
  const tax = new Decimal(input.taxAmount);
  const tip = new Decimal(input.tipAmount);
  const discount = new Decimal(input.discountAmount);
  const total = new Decimal(input.totalAmount);

  const netExpense = subtotal.plus(tip).minus(discount);
  const lines: JournalLineDraft[] = [];

  if (netExpense.greaterThan(0)) {
    lines.push({
      accountId: input.expenseAccountId,
      debit: netExpense.toFixed(2),
      credit: "0.00",
    });
  }

  if (tax.greaterThan(0)) {
    lines.push({
      accountId: input.taxAccountId,
      debit: tax.toFixed(2),
      credit: "0.00",
    });
  }

  lines.push({
    accountId: input.creditAccountId,
    debit: "0.00",
    credit: total.toFixed(2),
  });

  const sumDebit = lines.reduce((acc, l) => acc.plus(l.debit), new Decimal(0));
  const sumCredit = lines.reduce((acc, l) => acc.plus(l.credit), new Decimal(0));

  if (!sumDebit.equals(sumCredit)) {
    throw new Error(
      `Journal entry is not balanced: debits (${sumDebit.toFixed(2)}) != credits (${sumCredit.toFixed(2)})`
    );
  }

  return lines;
}

export async function postInvoiceToLedger(
  tx: Prisma.TransactionClient,
  invoiceId: string
) {
  const invoice = await tx.invoice.findUnique({
    where: { id: invoiceId },
    include: { journalEntry: true },
  });

  if (!invoice) {
    throw new Error("Invoice not found");
  }
  if (invoice.journalEntry) {
    throw new Error("Invoice already posted to ledger (posted entries are immutable)");
  }

  const accounts = await tx.account.findMany();
  const byCode = new Map(accounts.map((a) => [a.code, a.id]));

  const expenseAccountId =
    invoice.categoryAccountId ?? byCode.get("5900");
  const taxAccountId = byCode.get("5700");
  const creditCode = resolveCreditAccountCode(
    invoice.docType,
    invoice.paymentMethod
  );
  const creditAccountId = byCode.get(creditCode);

  if (!expenseAccountId || !taxAccountId || !creditAccountId) {
    throw new Error("Required Chart of Accounts entries are missing");
  }

  const lines = buildBalancedJournalLines({
    expenseAccountId,
    taxAccountId,
    creditAccountId,
    subtotal: invoice.subtotal.toString(),
    taxAmount: invoice.taxAmount.toString(),
    tipAmount: invoice.tipAmount.toString(),
    discountAmount: invoice.discountAmount.toString(),
    totalAmount: invoice.totalAmount.toString(),
  });

  return tx.journalEntry.create({
    data: {
      invoiceId: invoice.id,
      entryDate: invoice.issueDate ?? new Date(),
      currency: invoice.currency,
      description: `${invoice.vendorNameRaw || "Expense"} (${invoice.invoiceNumber || invoice.id.slice(0, 8)})`,
      lines: {
        create: lines,
      },
    },
    include: {
      lines: {
        include: { account: { select: { code: true, name: true } } },
      },
    },
  });
}
