import { prisma } from "./db";
import { normalizeVendorName } from "./validator";

export async function lookupVendorDefaultAccount(
  vendorRaw: string | null | undefined
): Promise<{ vendorId: string; defaultAccountId: string | null } | null> {
  if (!vendorRaw?.trim()) return null;
  const canonicalName = normalizeVendorName(vendorRaw);
  if (!canonicalName) return null;

  const vendor = await prisma.vendor.findUnique({
    where: { canonicalName },
    select: { id: true, defaultAccountId: true },
  });

  return vendor
    ? { vendorId: vendor.id, defaultAccountId: vendor.defaultAccountId }
    : null;
}

export async function rememberVendorAccount(
  vendorRaw: string,
  accountId: string
): Promise<string> {
  const canonicalName = normalizeVendorName(vendorRaw);
  const vendor = await prisma.vendor.upsert({
    where: { canonicalName },
    update: { defaultAccountId: accountId },
    create: {
      canonicalName,
      displayName: vendorRaw.trim(),
      defaultAccountId: accountId,
    },
    select: { id: true },
  });
  return vendor.id;
}
