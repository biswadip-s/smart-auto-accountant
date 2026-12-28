import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { validateExtraction } from "@/lib/validator";

const PatchInvoiceSchema = z.object({
  docType: z.enum(["receipt", "invoice"]).optional(),
  vendorNameRaw: z.string().min(1).nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
  issueDate: z.string().nullable().optional(),
  currency: z.string().min(3).max(3).optional(),
  subtotal: z.string().optional(),
  taxAmount: z.string().optional(),
  tipAmount: z.string().optional(),
  discountAmount: z.string().optional(),
  totalAmount: z.string().optional(),
  paymentMethod: z.string().nullable().optional(),
  categoryAccountId: z.string().nullable().optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      document: true,
      categoryAccount: { select: { id: true, code: true, name: true } },
      lineItems: true,
      issues: true,
      journalEntry: {
        include: {
          lines: {
            include: { account: { select: { code: true, name: true } } },
          },
        },
      },
    },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  return NextResponse.json({ invoice });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();
  const parsed = PatchInvoiceSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existing = await prisma.invoice.findUnique({
    where: { id },
    include: { document: true, lineItems: true, journalEntry: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }
  if (existing.journalEntry) {
    return NextResponse.json(
      { error: "Posted invoices are immutable and cannot be edited." },
      { status: 409 }
    );
  }

  const d = parsed.data;
  const updated = await prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.update({
      where: { id },
      data: {
        docType: d.docType ?? existing.docType,
        vendorNameRaw:
          d.vendorNameRaw !== undefined ? d.vendorNameRaw : existing.vendorNameRaw,
        invoiceNumber:
          d.invoiceNumber !== undefined ? d.invoiceNumber : existing.invoiceNumber,
        issueDate:
          d.issueDate !== undefined
            ? d.issueDate
              ? new Date(d.issueDate)
              : null
            : existing.issueDate,
        currency: d.currency ? d.currency.toUpperCase() : existing.currency,
        subtotal: d.subtotal ?? existing.subtotal,
        taxAmount: d.taxAmount ?? existing.taxAmount,
        tipAmount: d.tipAmount ?? existing.tipAmount,
        discountAmount: d.discountAmount ?? existing.discountAmount,
        totalAmount: d.totalAmount ?? existing.totalAmount,
        paymentMethod:
          d.paymentMethod !== undefined ? d.paymentMethod : existing.paymentMethod,
        categoryAccountId:
          d.categoryAccountId !== undefined
            ? d.categoryAccountId
            : existing.categoryAccountId,
      },
      include: { lineItems: true, document: true },
    });

    const newIssues = validateExtraction({
      docType: inv.docType,
      vendorName: inv.vendorNameRaw,
      invoiceNumber: inv.invoiceNumber,
      issueDate: inv.issueDate ? inv.issueDate.toISOString().slice(0, 10) : null,
      currency: inv.currency,
      subtotal: inv.subtotal.toString(),
      taxAmount: inv.taxAmount.toString(),
      tipAmount: inv.tipAmount.toString(),
      discountAmount: inv.discountAmount.toString(),
      totalAmount: inv.totalAmount.toString(),
      paymentMethod: inv.paymentMethod,
      suggestedAccountCode: "5900",
      confidenceScore: Number(inv.document.confidenceScore ?? 1),
      lineItems: inv.lineItems.map((li) => ({
        description: li.description,
        quantity: li.quantity.toString(),
        unitPrice: li.unitPrice.toString(),
        lineTotal: li.lineTotal.toString(),
      })),
    });

    await tx.validationIssue.deleteMany({ where: { invoiceId: id } });
    if (newIssues.length > 0) {
      await tx.validationIssue.createMany({
        data: newIssues.map((iss) => ({ ...iss, invoiceId: id })),
      });
    }

    return tx.invoice.findUniqueOrThrow({
      where: { id },
      include: {
        document: true,
        categoryAccount: { select: { id: true, code: true, name: true } },
        lineItems: true,
        issues: true,
      },
    });
  });

  return NextResponse.json({ invoice: updated });
}
