import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const entries = await prisma.journalEntry.findMany({
    include: {
      invoice: {
        select: {
          id: true,
          vendorNameRaw: true,
          invoiceNumber: true,
          docType: true,
        },
      },
      lines: {
        include: {
          account: { select: { code: true, name: true, type: true } },
        },
        orderBy: { debit: "desc" },
      },
    },
    orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ entries });
}
