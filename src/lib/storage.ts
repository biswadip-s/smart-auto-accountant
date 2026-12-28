import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export function getStorageRoot(): string {
  return path.resolve(process.cwd(), process.env.STORAGE_DIR || "./storage/uploads");
}

export function safeResolveStoragePath(storageRoot: string, storageKey: string): string {
  const root = path.resolve(storageRoot);
  const resolved = path.resolve(root, storageKey);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) {
    throw new Error("Invalid storage key: path traversal blocked");
  }
  return resolved;
}

export async function saveUploadedFile(
  buffer: Buffer,
  extension: string
): Promise<{ storageKey: string; sha256Hash: string }> {
  const sha256Hash = crypto.createHash("sha256").update(buffer).digest("hex");
  const safeExt = extension.replace(/[^a-zA-Z0-9.]/g, "").toLowerCase() || ".bin";
  const storageKey = `${crypto.randomUUID()}${safeExt.startsWith(".") ? safeExt : `.${safeExt}`}`;

  const root = getStorageRoot();
  await fs.mkdir(root, { recursive: true });
  const target = safeResolveStoragePath(root, storageKey);
  await fs.writeFile(target, buffer);

  return { storageKey, sha256Hash };
}
