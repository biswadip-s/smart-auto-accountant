import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { DocumentStatus } from "@/generated/prisma/client";

export async function GET(request: NextRequest) {
  const statusParam = request.nextUrl.searchParams.get("status");
  const validStatuses = new Set<string>(Object.values(DocumentStatus));
  const where =
    statusParam && validStatuses.has(statusParam)
      ? { status: statusParam as DocumentStatus }
      : undefined;

  const documents = await prisma.document.findMany({
    where,
    include: {
      invoice: {
        include: {
          categoryAccount: { select: { id: true, code: true, name: true } },
          issues: true,
          lineItems: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ documents });
}
