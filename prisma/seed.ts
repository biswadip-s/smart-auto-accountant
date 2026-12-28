import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, AccountType, DocumentStatus, DocType, IssueSeverity } from "../src/generated/prisma/client";
import { postInvoiceToLedger } from "../src/lib/ledger";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const ACCOUNTS: Array<{ code: string; name: string; type: AccountType }> = [
  { code: "1000", name: "Cash & Bank", type: "asset" },
  { code: "2000", name: "Accounts Payable", type: "liability" },
  { code: "2100", name: "Credit Card Payable", type: "liability" },
  { code: "5100", name: "Meals & Entertainment", type: "expense" },
  { code: "5200", name: "Travel & Lodging", type: "expense" },
  { code: "5300", name: "Software & SaaS", type: "expense" },
  { code: "5400", name: "Office Supplies", type: "expense" },
  { code: "5500", name: "Utilities & Internet", type: "expense" },
  { code: "5600", name: "Equipment & Hardware", type: "expense" },
  { code: "5700", name: "Tax Paid", type: "expense" },
  { code: "5900", name: "Misc Expense", type: "expense" },
];

async function main() {
  for (const acc of ACCOUNTS) {
    await prisma.account.upsert({
      where: { code: acc.code },
      update: { name: acc.name, type: acc.type },
      create: acc,
    });
  }

  const accountByCode = new Map(
    (await prisma.account.findMany()).map((a) => [a.code, a.id])
  );

  const sampleDocs: Array<{
    sha256Hash: string;
    filename: string;
    mimeType: string;
    status: DocumentStatus;
    confidenceScore: string;
    docType: DocType;
    vendorRaw: string;
    vendorCanonical: string;
    invoiceNumber: string;
    issueDate: Date;
    currency: string;
    subtotal: string;
    taxAmount: string;
    tipAmount: string;
    discountAmount: string;
    totalAmount: string;
    paymentMethod: string;
    accountCode: string;
    items: Array<{ description: string; quantity: string; unitPrice: string; lineTotal: string }>;
    issues?: Array<{ code: string; severity: IssueSeverity; message: string }>;
  }> = [
    {
      sha256Hash: "seed-vercel-2026-12-02",
      filename: "vercel-pro-dec-2026.pdf",
      mimeType: "application/pdf",
      status: "approved",
      confidenceScore: "0.980",
      docType: "invoice",
      vendorRaw: "Vercel Inc.",
      vendorCanonical: "vercel",
      invoiceNumber: "INV-2026-8841",
      issueDate: new Date("2026-12-02"),
      currency: "USD",
      subtotal: "40.00",
      taxAmount: "3.20",
      tipAmount: "0.00",
      discountAmount: "0.00",
      totalAmount: "43.20",
      paymentMethod: "credit_card",
      accountCode: "5300",
      items: [
        { description: "Pro Plan (2 seats)", quantity: "2", unitPrice: "20.00", lineTotal: "40.00" },
      ],
    },
    {
      sha256Hash: "seed-bluebottle-2026-12-09",
      filename: "blue-bottle-client-coffee.png",
      mimeType: "image/png",
      status: "approved",
      confidenceScore: "0.960",
      docType: "receipt",
      vendorRaw: "Blue Bottle Coffee #14",
      vendorCanonical: "blue bottle coffee",
      invoiceNumber: "RCP-4410",
      issueDate: new Date("2026-12-09"),
      currency: "USD",
      subtotal: "18.50",
      taxAmount: "1.62",
      tipAmount: "3.00",
      discountAmount: "0.00",
      totalAmount: "23.12",
      paymentMethod: "credit_card",
      accountCode: "5100",
      items: [
        { description: "Pour Over Coffee", quantity: "2", unitPrice: "6.50", lineTotal: "13.00" },
        { description: "Almond Croissant", quantity: "1", unitPrice: "5.50", lineTotal: "5.50" },
      ],
    },
    {
      sha256Hash: "seed-staples-mismatch-2026-12-14",
      filename: "office-depot-paper-receipt.jpg",
      mimeType: "image/jpeg",
      status: "needs_review",
      confidenceScore: "0.840",
      docType: "receipt",
      vendorRaw: "Office Depot #402",
      vendorCanonical: "office depot",
      invoiceNumber: "OD-91822",
      issueDate: new Date("2026-12-14"),
      currency: "USD",
      subtotal: "84.00",
      taxAmount: "6.72",
      tipAmount: "0.00",
      discountAmount: "0.00",
      totalAmount: "95.72",
      paymentMethod: "debit_card",
      accountCode: "5400",
      items: [
        { description: "Laser Printer Paper (Case)", quantity: "2", unitPrice: "32.00", lineTotal: "64.00" },
        { description: "USB-C Hub", quantity: "1", unitPrice: "20.00", lineTotal: "20.00" },
      ],
      issues: [
        {
          code: "MATH_MISMATCH",
          severity: "error",
          message: "Subtotal (84.00) + Tax (6.72) = 90.72, but receipt total says 95.72 (diff 5.00).",
        },
        {
          code: "LOW_CONFIDENCE",
          severity: "warning",
          message: "Extraction confidence 0.84 is below auto-approve threshold 0.90.",
        },
      ],
    },
    {
      sha256Hash: "seed-hetzner-eur-2026-11-28",
      filename: "hetzner-cloud-nov-2026.pdf",
      mimeType: "application/pdf",
      status: "approved",
      confidenceScore: "0.970",
      docType: "invoice",
      vendorRaw: "Hetzner Online GmbH",
      vendorCanonical: "hetzner online",
      invoiceNumber: "HTZ-2026-1190",
      issueDate: new Date("2026-11-28"),
      currency: "EUR",
      subtotal: "29.00",
      taxAmount: "5.51",
      tipAmount: "0.00",
      discountAmount: "0.00",
      totalAmount: "34.51",
      paymentMethod: "credit_card",
      accountCode: "5300",
      items: [
        { description: "CPX31 Cloud Server", quantity: "1", unitPrice: "29.00", lineTotal: "29.00" },
      ],
    },
  ];

  for (const s of sampleDocs) {
    const existing = await prisma.document.findUnique({
      where: { sha256Hash: s.sha256Hash },
      include: { invoice: { include: { journalEntry: true } } },
    });
    if (existing) {
      if (s.status === "approved" && existing.invoice && !existing.invoice.journalEntry) {
        await prisma.$transaction((tx) => postInvoiceToLedger(tx, existing.invoice!.id));
      }
      continue;
    }

    const accountId = accountByCode.get(s.accountCode)!;
    const vendor = await prisma.vendor.upsert({
      where: { canonicalName: s.vendorCanonical },
      update: {},
      create: {
        canonicalName: s.vendorCanonical,
        displayName: s.vendorRaw,
        defaultAccountId: accountId,
      },
    });

    const createdDoc = await prisma.document.create({
      data: {
        filename: s.filename,
        mimeType: s.mimeType,
        fileSizeBytes: 24576,
        storageKey: `seed/${s.sha256Hash}`,
        sha256Hash: s.sha256Hash,
        status: s.status,
        extractorProvider: "mock",
        confidenceScore: s.confidenceScore,
        processedAt: new Date(),
        invoice: {
          create: {
            docType: s.docType,
            vendorNameRaw: s.vendorRaw,
            vendorId: vendor.id,
            invoiceNumber: s.invoiceNumber,
            issueDate: s.issueDate,
            currency: s.currency,
            subtotal: s.subtotal,
            taxAmount: s.taxAmount,
            tipAmount: s.tipAmount,
            discountAmount: s.discountAmount,
            totalAmount: s.totalAmount,
            paymentMethod: s.paymentMethod,
            categoryAccountId: accountId,
            reviewedByUser: s.status === "approved",
            lineItems: { create: s.items },
            issues: s.issues ? { create: s.issues } : undefined,
          },
        },
      },
      include: { invoice: true },
    });

    if (s.status === "approved" && createdDoc.invoice) {
      await prisma.$transaction((tx) => postInvoiceToLedger(tx, createdDoc.invoice!.id));
    }
  }

  console.log("Seeded Chart of Accounts and sample documents.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
