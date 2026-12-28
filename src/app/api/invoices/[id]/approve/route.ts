import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { postInvoiceToLedger } from "@/lib/ledger";
import { rememberVendorAccount } from "@/lib/vendor-memory";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: { journalEntry: true },
      });

      if (!invoice) {
        return { error: "Invoice not found", status: 404 as const };
      }
      if (invoice.journalEntry) {
        return { error: "Invoice is already posted to the ledger", status: 409 as const };
      }

      await tx.validationIssue.updateMany({
        where: { invoiceId: id },
        data: { resolved: true },
      });

      await tx.invoice.update({
        where: { id },
        data: { reviewedByUser: true },
      });

      await tx.document.update({
        where: { id: invoice.documentId },
        data: { status: "approved" },
      });

      const entry = await postInvoiceToLedger(tx, id);

      if (invoice.vendorNameRaw && invoice.categoryAccountId) {
        await rememberVendorAccount(invoice.vendorNameRaw, invoice.categoryAccountId);
      }

      return { entry, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ journalEntry: result.entry });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post ledger entry" },
      { status: 400 }
    );
  }
}
