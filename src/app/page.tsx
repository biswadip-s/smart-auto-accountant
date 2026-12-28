"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, AlertTriangle, CheckCircle2, FileText } from "lucide-react";
import { SpendCharts } from "@/components/SpendCharts";
import { StatusBadge } from "@/components/StatusBadge";

interface CurrencySummary {
  currency: string;
  totalSpend: string;
  taxTotal: string;
  invoiceCount: number;
  byCategory: Array<{ name: string; value: number }>;
  monthlyTrend: Array<{ month: string; amount: number }>;
}

interface SummaryResponse {
  totalDocuments: number;
  reviewQueueCount: number;
  approvedCount: number;
  autoApprovedRate: number;
  currencies: string[];
  byCurrency: Record<string, CurrencySummary>;
}

interface DocumentRow {
  id: string;
  filename: string;
  status: string;
  createdAt: string;
  invoice: {
    vendorNameRaw: string | null;
    issueDate: string | null;
    currency: string;
    totalAmount: string;
    categoryAccount: { name: string } | null;
  } | null;
}

function formatCurrency(amount: string | number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [selectedCurrency, setSelectedCurrency] = useState<string>("USD");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/dashboard/summary").then((r) => r.json()),
      fetch("/api/documents").then((r) => r.json()),
    ])
      .then(([sumData, docData]) => {
        setSummary(sumData);
        setDocuments(docData.documents ?? []);
        if (sumData.currencies?.length && !sumData.currencies.includes("USD")) {
          setSelectedCurrency(sumData.currencies[0]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const activeBucket = summary?.byCurrency?.[selectedCurrency];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Financial Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Automated receipt ingestion, math verification, and expense tracking.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {summary && summary.currencies.length > 0 && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              {summary.currencies.map((cur) => (
                <button
                  key={cur}
                  onClick={() => setSelectedCurrency(cur)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    selectedCurrency === cur
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          )}

          <Link
            href="/upload"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-slate-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Upload Receipt
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 bg-white p-5 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">
              Total Spend ({selectedCurrency})
            </p>
            <p className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              {formatCurrency(activeBucket?.totalSpend ?? 0, selectedCurrency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {activeBucket?.invoiceCount ?? 0} documents in {selectedCurrency}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">
              Tax Paid ({selectedCurrency})
            </p>
            <p className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              {formatCurrency(activeBucket?.taxTotal ?? 0, selectedCurrency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Tracked separately per currency
            </p>
          </div>

          <Link
            href="/review"
            className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 hover:border-slate-300 transition-colors group"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Needs Review</p>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              {summary?.reviewQueueCount ?? 0}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 group-hover:text-slate-700 inline-flex items-center gap-0.5">
              Open queue <ArrowUpRight className="h-3 w-3" />
            </p>
          </Link>

          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">
                Auto-Verified
              </p>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
              {summary?.autoApprovedRate ?? 0}%
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {summary?.approvedCount ?? 0} of {summary?.totalDocuments ?? 0} passed checks
            </p>
          </div>
        </div>
      )}

      {/* Charts */}
      <SpendCharts
        currency={selectedCurrency}
        monthlyTrend={activeBucket?.monthlyTrend ?? []}
        byCategory={activeBucket?.byCategory ?? []}
      />

      {/* Recent Activity */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Documents
            </h2>
            <p className="text-xs text-slate-500">
              Latest processed receipts and invoices
            </p>
          </div>
          <Link
            href="/review"
            className="text-xs font-medium text-slate-700 hover:text-slate-900"
          >
            View all →
          </Link>
        </div>

        {documents.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No documents yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Upload your first receipt or invoice to see live extraction.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {documents.slice(0, 6).map((doc) => (
                <div key={doc.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {doc.invoice?.vendorNameRaw || doc.filename}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {doc.invoice?.categoryAccount?.name ?? "Uncategorized"} ·{" "}
                      {doc.invoice?.issueDate?.slice(0, 10) ?? "No date"}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                      {doc.invoice
                        ? formatCurrency(doc.invoice.totalAmount, doc.invoice.currency)
                        : "—"}
                    </p>
                    <StatusBadge status={doc.status} />
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop / Laptop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-medium">Vendor</th>
                    <th className="px-5 py-3 font-medium">Category</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {documents.slice(0, 8).map((doc) => (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        <div>{doc.invoice?.vendorNameRaw || doc.filename}</div>
                        <div className="text-xs font-normal text-slate-400">
                          {doc.filename}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {doc.invoice?.categoryAccount?.name ?? "Uncategorized"}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 font-mono text-xs">
                        {doc.invoice?.issueDate?.slice(0, 10) ?? "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={doc.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums font-medium text-slate-900">
                        {doc.invoice
                          ? formatCurrency(doc.invoice.totalAmount, doc.invoice.currency)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
