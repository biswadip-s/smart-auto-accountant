"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { UploadCloud, FileCheck2, AlertCircle, Loader2, ArrowRight } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";

interface UploadedResult {
  id: string;
  filename: string;
  status: string;
  confidenceScore: string | null;
  invoice: {
    vendorNameRaw: string | null;
    invoiceNumber: string | null;
    issueDate: string | null;
    currency: string;
    subtotal: string;
    taxAmount: string;
    tipAmount: string;
    totalAmount: string;
    categoryAccount: { code: string; name: string } | null;
    lineItems: Array<{
      id: string;
      description: string;
      quantity: string;
      unitPrice: string;
      lineTotal: string;
    }>;
    issues: Array<{
      id: string;
      code: string;
      severity: string;
      message: string;
    }>;
  } | null;
}

export default function UploadPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadedResult | null>(null);

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Upload failed");
        return;
      }

      setResult(data.document);
    } catch {
      setError("Network error while uploading file.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Upload Receipt or Invoice
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Accepts PNG, JPG, WEBP, or PDF up to 15 MB. Duplicates are caught automatically via SHA-256.
        </p>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-8 sm:p-12 text-center transition-colors bg-white ${
          dragging
            ? "border-slate-900 bg-slate-50"
            : "border-slate-300 hover:border-slate-400"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-700">
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>
        <p className="mt-4 text-sm font-medium text-slate-900">
          {uploading ? "Extracting & verifying math..." : "Tap to choose a file, or drag and drop"}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Tip for testing Mock mode: name a file <code className="bg-slate-100 px-1 py-0.5 rounded">aws-invoice.pdf</code> (clean) or{" "}
          <code className="bg-slate-100 px-1 py-0.5 rounded">hardware-mismatch.png</code> (triggers review flag).
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm text-rose-800">{error}</div>
        </div>
      )}

      {/* Extraction Result */}
      {result && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileCheck2 className="h-5 w-5 text-slate-700" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {result.invoice?.vendorNameRaw || result.filename}
                </h2>
                <p className="text-xs text-slate-500">
                  {result.filename} · Confidence{" "}
                  {result.confidenceScore ? `${Math.round(Number(result.confidenceScore) * 100)}%` : "—"}
                </p>
              </div>
            </div>
            <StatusBadge status={result.status} />
          </div>

          {result.invoice && (
            <div className="p-5 space-y-5">
              {result.invoice.issues.length > 0 && (
                <div className="space-y-2">
                  {result.invoice.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
                    >
                      <span className="font-semibold">{issue.code}:</span>{" "}
                      {issue.message}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Invoice #</p>
                  <p className="font-medium font-mono text-slate-900 mt-0.5">
                    {result.invoice.invoiceNumber || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Date</p>
                  <p className="font-medium font-mono text-slate-900 mt-0.5">
                    {result.invoice.issueDate?.slice(0, 10) || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Category</p>
                  <p className="font-medium text-slate-900 mt-0.5">
                    {result.invoice.categoryAccount?.name || "Uncategorized"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total ({result.invoice.currency})</p>
                  <p className="font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                    {result.invoice.totalAmount}
                  </p>
                </div>
              </div>

              {result.invoice.lineItems.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Line Items
                  </p>
                  <div className="space-y-1.5">
                    {result.invoice.lineItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-xs py-1"
                      >
                        <span className="text-slate-700">
                          {item.description}{" "}
                          <span className="text-slate-400">
                            ({item.quantity} × {item.unitPrice})
                          </span>
                        </span>
                        <span className="font-mono tabular-nums font-medium text-slate-900">
                          {item.lineTotal}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <Link
                  href="/review"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 hover:underline"
                >
                  Open in Review Queue <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
