import crypto from "node:crypto";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { saveUploadedFile } from "@/lib/storage";
import { getExtractor } from "@/lib/extractors";
import { findFuzzyDuplicateInvoices } from "@/lib/dedupe";
import { lookupVendorDefaultAccount } from "@/lib/vendor-memory";
import { postInvoiceToLedger } from "@/lib/ledger";
import { canAutoApprove, normalizeVendorName, validateExtraction } from "@/lib/validator";

const MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported file type "${file.type}". Use PNG, JPG, WEBP, or PDF.` },
      { status: 415 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 15 MB upload limit." },
      { status: 413 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const sha256Hash = crypto.createHash("sha256").update(buffer).digest("hex");

  const existing = await prisma.document.findUnique({
    where: { sha256Hash },
    select: { id: true, filename: true },
  });

  if (existing) {
    return NextResponse.json(
      {
        error: `Duplicate file detected (matches "${existing.filename}").`,
        existingDocumentId: existing.id,
      },
      { status: 409 }
    );
  }

  const ext = path.extname(file.name) || ".bin";
  const { storageKey } = await saveUploadedFile(buffer, ext);

  let extractor;
  try {
    extractor = getExtractor();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Extractor configuration error" },
      { status: 500 }
    );
  }

  let extracted;
  try {
    extracted = await extractor.extract({
      buffer,
      mimeType: file.type,
      filename: file.name,
    });
  } catch (err) {
    const failedDoc = await prisma.document.create({
      data: {
        filename: file.name,
        mimeType: file.type,
        fileSizeBytes: file.size,
        storageKey,
        sha256Hash,
        status: "failed",
        extractorProvider: extractor.providerName,
        errorMessage: err instanceof Error ? err.message : "Extraction failed",
      },
    });
    return NextResponse.json(
      { error: failedDoc.errorMessage, documentId: failedDoc.id },
      { status: 502 }
    );
  }

  const threshold = Number(process.env.CONFIDENCE_THRESHOLD || "0.90");
  const issues = validateExtraction(extracted, threshold);

  const fuzzyDupes = await findFuzzyDuplicateInvoices({
    vendorName: extracted.vendorName,
    issueDate: extracted.issueDate,
    totalAmount: extracted.totalAmount,
    invoiceNumber: extracted.invoiceNumber,
  });

  if (fuzzyDupes.length > 0) {
    issues.push({
      code: "DUPLICATE_FUZZY",
      severity: "warning",
      message: `Possible duplicate of existing invoice (${fuzzyDupes[0].vendorNameRaw || "Unknown"} on ${fuzzyDupes[0].issueDate?.toISOString().slice(0, 10) || "unknown date"}).`,
    });
  }

  const status = canAutoApprove(issues) ? "approved" : "needs_review";

  const remembered = await lookupVendorDefaultAccount(extracted.vendorName);
  const suggestedAccount =
    (await prisma.account.findUnique({ where: { code: extracted.suggestedAccountCode } })) ??
    (await prisma.account.findUnique({ where: { code: "5900" } }));

  const categoryAccountId = remembered?.defaultAccountId ?? suggestedAccount?.id ?? null;

  let vendorId = remembered?.vendorId ?? null;
  if (!vendorId && extracted.vendorName) {
    const canonical = normalizeVendorName(extracted.vendorName);
    const vendor = await prisma.vendor.upsert({
      where: { canonicalName: canonical },
      update: {},
      create: {
        canonicalName: canonical,
        displayName: extracted.vendorName,
        defaultAccountId: categoryAccountId,
      },
    });
    vendorId = vendor.id;
  }

  const document = await prisma.$transaction(async (tx) => {
    const created = await tx.document.create({
      data: {
        filename: file.name,
        mimeType: file.type,
        fileSizeBytes: file.size,
        storageKey,
        sha256Hash,
        status,
        extractorProvider: extractor.providerName,
        rawExtractionJson: extracted,
        confidenceScore: extracted.confidenceScore.toFixed(3),
        processedAt: new Date(),
        invoice: {
          create: {
            docType: extracted.docType,
            vendorNameRaw: extracted.vendorName,
            vendorId,
            invoiceNumber: extracted.invoiceNumber ?? null,
            issueDate: extracted.issueDate ? new Date(extracted.issueDate) : null,
            currency: extracted.currency.toUpperCase(),
            subtotal: extracted.subtotal,
            taxAmount: extracted.taxAmount,
            tipAmount: extracted.tipAmount,
            discountAmount: extracted.discountAmount,
            totalAmount: extracted.totalAmount ?? "0.00",
            paymentMethod: extracted.paymentMethod ?? null,
            categoryAccountId,
            reviewedByUser: status === "approved",
            lineItems: {
              create: extracted.lineItems.map((li) => ({
                description: li.description,
                quantity: li.quantity,
                unitPrice: li.unitPrice,
                lineTotal: li.lineTotal,
              })),
            },
            issues: issues.length > 0 ? { create: issues } : undefined,
          },
        },
      },
      include: {
        invoice: true,
      },
    });

    if (status === "approved" && created.invoice) {
      await postInvoiceToLedger(tx, created.invoice.id);
    }

    return tx.document.findUniqueOrThrow({
      where: { id: created.id },
      include: {
        invoice: {
          include: {
            categoryAccount: { select: { id: true, code: true, name: true } },
            issues: true,
            lineItems: true,
            journalEntry: { include: { lines: true } },
          },
        },
      },
    });
  });

  return NextResponse.json({ document }, { status: 201 });
}
