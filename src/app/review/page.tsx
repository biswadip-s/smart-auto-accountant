"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Plus, ArrowRight } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";

interface DocumentItem {
  id: string;
  filename: string;
  status: string;
  confidenceScore: string | null;
  invoice: {
    id: string;
    vendorNameRaw: string | null;
    invoiceNumber: string | null;
    issueDate: string | null;
    currency: string;
    totalAmount: string;
    categoryAccount: { code: string; name: string } | null;
    issues: Array<{ id: string; code: string; severity: string; message: string }>;
  } | null;
}

export default function ReviewQueuePage() {
  const [filter, setFilter] = useState<"all" | "needs_review" | "approved">("all");
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    const url =
      filter === "all" ? "/api/documents" : `/api/documents?status=${filter}`;
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (!ignore) setDocuments(data.documents ?? []);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Review Queue
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Documents flagged by deterministic math, currency, or confidence checks.
          </p>
        </div>
        <Link
          href="/upload"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-slate-800 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Upload Receipt
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {(
          [
            { key: "all", label: "All" },
            { key: "needs_review", label: "Needs Review" },
            { key: "approved", label: "Verified" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              if (tab.key !== filter) {
                setLoading(true);
                setFilter(tab.key);
              }
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              filter === tab.key
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-900">Queue is clear</p>
          <p className="text-xs text-slate-500 mt-1">
            No documents match this filter right now.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-sm font-semibold text-slate-900">
                      {doc.invoice?.vendorNameRaw || doc.filename}
                    </h2>
                    <StatusBadge status={doc.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {doc.filename} ·{" "}
                    {doc.invoice?.categoryAccount
                      ? `${doc.invoice.categoryAccount.code} ${doc.invoice.categoryAccount.name}`
                      : "Uncategorized"}{" "}
                    · {doc.invoice?.issueDate?.slice(0, 10) ?? "No date"}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-base font-semibold font-mono tabular-nums text-slate-900">
                    {doc.invoice
                      ? new Intl.NumberFormat("en-US", {
                          style: "currency",
                          currency: doc.invoice.currency,
                        }).format(Number(doc.invoice.totalAmount))
                      : "—"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Confidence:{" "}
                    {doc.confidenceScore
                      ? `${Math.round(Number(doc.confidenceScore) * 100)}%`
                      : "—"}
                  </p>
                </div>
              </div>

              {doc.invoice && doc.invoice.issues.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {doc.invoice.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong className="font-semibold">{issue.code}:</strong>{" "}
                        {issue.message}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {doc.invoice && (
                <div className="pt-1 flex justify-end">
                  <Link
                    href={`/review/${doc.invoice.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 hover:underline"
                  >
                    {doc.status === "approved" ? "Inspect Entry" : "Review & Approve"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
