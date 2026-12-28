"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lock,
  Save,
  Loader2,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";

interface Account {
  id: string;
  code: string;
  name: string;
}

interface InvoiceDetail {
  id: string;
  docType: "receipt" | "invoice";
  vendorNameRaw: string | null;
  invoiceNumber: string | null;
  issueDate: string | null;
  currency: string;
  subtotal: string;
  taxAmount: string;
  tipAmount: string;
  discountAmount: string;
  totalAmount: string;
  paymentMethod: string | null;
  categoryAccountId: string | null;
  document: {
    id: string;
    filename: string;
    mimeType: string;
    status: string;
    storageKey: string;
    confidenceScore: string | null;
  };
  issues: Array<{
    id: string;
    code: string;
    severity: string;
    message: string;
    resolved: boolean;
  }>;
  lineItems: Array<{
    id: string;
    description: string;
    quantity: string;
    unitPrice: string;
    lineTotal: string;
  }>;
  journalEntry: {
    id: string;
    entryDate: string;
    currency: string;
    description: string;
    lines: Array<{
      id: string;
      debit: string;
      credit: string;
      account: { code: string; name: string };
    }>;
  } | null;
}

export default function SplitPaneReviewerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [form, setForm] = useState({
    vendorNameRaw: "",
    invoiceNumber: "",
    issueDate: "",
    currency: "USD",
    subtotal: "0.00",
    taxAmount: "0.00",
    tipAmount: "0.00",
    discountAmount: "0.00",
    totalAmount: "0.00",
    paymentMethod: "credit_card",
    categoryAccountId: "",
  });

  useEffect(() => {
    Promise.all([
      fetch(`/api/invoices/${id}`).then((r) => r.json()),
      fetch("/api/accounts").then((r) => r.json()),
    ])
      .then(([invData, accData]) => {
        setAccounts(accData.accounts ?? []);
        if (invData.invoice) {
          const inv: InvoiceDetail = invData.invoice;
          setInvoice(inv);
          setForm({
            vendorNameRaw: inv.vendorNameRaw || "",
            invoiceNumber: inv.invoiceNumber || "",
            issueDate: inv.issueDate ? inv.issueDate.slice(0, 10) : "",
            currency: inv.currency || "USD",
            subtotal: inv.subtotal,
            taxAmount: inv.taxAmount,
            tipAmount: inv.tipAmount,
            discountAmount: inv.discountAmount,
            totalAmount: inv.totalAmount,
            paymentMethod: inv.paymentMethod || "credit_card",
            categoryAccountId: inv.categoryAccountId || "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          issueDate: form.issueDate || null,
          categoryAccountId: form.categoryAccountId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "err", text: data.error || "Save failed" });
        return;
      }
      setInvoice(data.invoice);
      setMessage({ type: "ok", text: "Saved and re-validated." });
    } catch {
      setMessage({ type: "err", text: "Network error saving changes." });
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove() {
    setPosting(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/invoices/${id}/approve`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "err", text: data.error || "Approval failed" });
        return;
      }
      const refreshed = await fetch(`/api/invoices/${id}`).then((r) => r.json());
      if (refreshed.invoice) setInvoice(refreshed.invoice);
      setMessage({ type: "ok", text: "Approved and posted balanced journal entry!" });
    } catch {
      setMessage({ type: "err", text: "Network error posting entry." });
    } finally {
      setPosting(false);
    }
  }

  if (loading) {
    return (
      <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
    );
  }

  if (!invoice) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-900">Invoice not found</p>
        <Link href="/review" className="mt-2 inline-block text-xs text-slate-600 underline">
          Back to Review Queue
        </Link>
      </div>
    );
  }

  const isPosted = Boolean(invoice.journalEntry);
  const isSeededOnly = invoice.document.storageKey.startsWith("seed/");
  const previewUrl = `/api/documents/${invoice.document.id}/file`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/review"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-semibold text-slate-900">
                {invoice.vendorNameRaw || invoice.document.filename}
              </h1>
              <StatusBadge status={invoice.document.status} />
            </div>
            <p className="text-xs text-slate-500">{invoice.document.filename}</p>
          </div>
        </div>

        {isPosted && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
            <Lock className="h-3.5 w-3.5" />
            Immutable Ledger Entry Posted
          </span>
        )}
      </div>

      {message && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            message.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Split-Pane Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Document Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Source Document
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {invoice.document.mimeType}
            </span>
          </div>

          <div className="p-4 bg-slate-50 min-h-[280px] flex items-center justify-center">
            {isSeededOnly ? (
              <div className="text-center py-10 px-4">
                <FileText className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-700">
                  Seeded Demo Record
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Upload a real PNG, JPG, or PDF via the Upload page to inspect its live document preview here.
                </p>
              </div>
            ) : invoice.document.mimeType === "application/pdf" ? (
              <iframe
                src={previewUrl}
                title={invoice.document.filename}
                className="w-full h-[460px] rounded-lg border border-slate-200 bg-white"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={invoice.document.filename}
                className="max-h-[480px] w-auto rounded-lg border border-slate-200 object-contain"
              />
            )}
          </div>
        </div>

        {/* Right: Editable Fields & Validation */}
        <div className="lg:col-span-7 space-y-5">
          {invoice.issues.length > 0 && (
            <div className="space-y-2">
              {invoice.issues.map((issue) => (
                <div
                  key={issue.id}
                  className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs ${
                    issue.resolved
                      ? "border-slate-200 bg-slate-50 text-slate-500 line-through"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>{issue.code}:</strong> {issue.message}
                  </span>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSave}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Vendor Name
                </label>
                <input
                  disabled={isPosted}
                  value={form.vendorNameRaw}
                  onChange={(e) => setForm({ ...form, vendorNameRaw: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Invoice / Receipt #
                </label>
                <input
                  disabled={isPosted}
                  value={form.invoiceNumber}
                  onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Issue Date
                </label>
                <input
                  type="date"
                  disabled={isPosted}
                  value={form.issueDate}
                  onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Currency
                </label>
                <input
                  disabled={isPosted}
                  maxLength={3}
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(
                [
                  ["subtotal", "Subtotal"],
                  ["taxAmount", "Tax"],
                  ["tipAmount", "Tip"],
                  ["discountAmount", "Discount"],
                  ["totalAmount", "Total"],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {label}
                  </label>
                  <input
                    disabled={isPosted}
                    value={form[field]}
                    onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono tabular-nums disabled:bg-slate-100"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Expense Category
                </label>
                <select
                  disabled={isPosted}
                  value={form.categoryAccountId}
                  onChange={(e) =>
                    setForm({ ...form, categoryAccountId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-100"
                >
                  <option value="">Select category…</option>
                  {accounts
                    .filter((a) => !["1000", "2000", "2100", "5700"].includes(a.code))
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.code} — {acc.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Payment Method
                </label>
                <select
                  disabled={isPosted}
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-100"
                >
                  <option value="credit_card">Credit Card (2100)</option>
                  <option value="debit_card">Debit Card / Bank (1000)</option>
                  <option value="cash">Cash (1000)</option>
                  <option value="unpaid">Unpaid / Accounts Payable (2000)</option>
                </select>
              </div>
            </div>

            {!isPosted && (
              <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save & Re-Validate
                </button>
                <button
                  type="button"
                  disabled={posting}
                  onClick={handleApprove}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs sm:text-sm font-medium text-white hover:bg-slate-800"
                >
                  {posting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Approve & Post to Ledger
                </button>
              </div>
            )}
          </form>

          {invoice.journalEntry && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Posted Double-Entry Journal ({invoice.journalEntry.currency})
                </h2>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-2.5 text-left font-medium">Account</th>
                    <th className="px-5 py-2.5 text-right font-medium">Debit</th>
                    <th className="px-5 py-2.5 text-right font-medium">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoice.journalEntry.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="px-5 py-2.5 text-slate-800">
                        <span className="font-mono text-xs text-slate-500 mr-2">
                          {line.account.code}
                        </span>
                        {line.account.name}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-900">
                        {Number(line.debit) > 0 ? line.debit : "—"}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-900">
                        {Number(line.credit) > 0 ? line.credit : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
