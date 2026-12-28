import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { escapeCsvCell } from "@/lib/csv";

export async function GET(request: NextRequest) {
  const format = request.nextUrl.searchParams.get("format") || "csv";

  const entries = await prisma.journalEntry.findMany({
    include: {
      invoice: {
        select: { vendorNameRaw: true, invoiceNumber: true },
      },
      lines: {
        include: {
          account: { select: { code: true, name: true } },
        },
      },
    },
    orderBy: { entryDate: "desc" },
  });

  if (format === "json") {
    return new NextResponse(JSON.stringify({ entries }, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="ledger-export.json"',
      },
    });
  }

  const header = [
    "Entry ID",
    "Date",
    "Vendor",
    "Invoice #",
    "Currency",
    "Account Code",
    "Account Name",
    "Debit",
    "Credit",
    "Description",
  ].map(escapeCsvCell);

  const rows: string[] = [header.join(",")];

  for (const entry of entries) {
    const dateStr = entry.entryDate.toISOString().slice(0, 10);
    for (const line of entry.lines) {
      rows.push(
        [
          entry.id,
          dateStr,
          entry.invoice.vendorNameRaw || "",
          entry.invoice.invoiceNumber || "",
          entry.currency,
          line.account.code,
          line.account.name,
          line.debit.toString(),
          line.credit.toString(),
          entry.description,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  }

  return new NextResponse(rows.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ledger-export.csv"',
    },
  });
}
