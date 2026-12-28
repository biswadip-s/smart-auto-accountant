import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { prisma } from "@/lib/db";

interface CurrencySummary {
  currency: string;
  totalSpend: string;
  taxTotal: string;
  invoiceCount: number;
  byCategory: Array<{ name: string; value: number }>;
  monthlyTrend: Array<{ month: string; amount: number }>;
}

export async function GET() {
  const [documents, invoices] = await Promise.all([
    prisma.document.findMany({ select: { status: true } }),
    prisma.invoice.findMany({
      include: {
        categoryAccount: { select: { name: true } },
      },
      orderBy: { issueDate: "asc" },
    }),
  ]);

  const totalDocuments = documents.length;
  const reviewQueueCount = documents.filter((d) => d.status === "needs_review").length;
  const approvedCount = documents.filter((d) => d.status === "approved").length;
  const autoApprovedRate =
    totalDocuments > 0 ? Math.round((approvedCount / totalDocuments) * 100) : 0;

  const grouped = new Map<
    string,
    {
      spend: Decimal;
      tax: Decimal;
      count: number;
      categories: Map<string, Decimal>;
      months: Map<string, Decimal>;
    }
  >();

  for (const inv of invoices) {
    const cur = inv.currency || "USD";
    if (!grouped.has(cur)) {
      grouped.set(cur, {
        spend: new Decimal(0),
        tax: new Decimal(0),
        count: 0,
        categories: new Map(),
        months: new Map(),
      });
    }
    const bucket = grouped.get(cur)!;
    const total = new Decimal(inv.totalAmount.toString());
    const tax = new Decimal(inv.taxAmount.toString());
    bucket.spend = bucket.spend.plus(total);
    bucket.tax = bucket.tax.plus(tax);
    bucket.count += 1;

    const catName = inv.categoryAccount?.name ?? "Uncategorized";
    bucket.categories.set(catName, (bucket.categories.get(catName) ?? new Decimal(0)).plus(total));

    const monthKey = inv.issueDate
      ? inv.issueDate.toISOString().slice(0, 7)
      : "Unknown";
    bucket.months.set(monthKey, (bucket.months.get(monthKey) ?? new Decimal(0)).plus(total));
  }

  const byCurrency: Record<string, CurrencySummary> = {};
  for (const [currency, data] of grouped.entries()) {
    byCurrency[currency] = {
      currency,
      totalSpend: data.spend.toFixed(2),
      taxTotal: data.tax.toFixed(2),
      invoiceCount: data.count,
      byCategory: Array.from(data.categories.entries()).map(([name, val]) => ({
        name,
        value: Number(val.toFixed(2)),
      })),
      monthlyTrend: Array.from(data.months.entries()).map(([month, val]) => ({
        month,
        amount: Number(val.toFixed(2)),
      })),
    };
  }

  return NextResponse.json({
    totalDocuments,
    reviewQueueCount,
    approvedCount,
    autoApprovedRate,
    currencies: Object.keys(byCurrency),
    byCurrency,
  });
}
