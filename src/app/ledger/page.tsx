"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Download } from "lucide-react";

interface Account {
  id: string;
  code: string;
  name: string;
  type: string;
}

interface JournalEntry {
  id: string;
  entryDate: string;
  currency: string;
  description: string;
  invoice: {
    id: string;
    vendorNameRaw: string | null;
    invoiceNumber: string | null;
  };
  lines: Array<{
    id: string;
    debit: string;
    credit: string;
    account: { code: string; name: string };
  }>;
}

export default function LedgerPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [tab, setTab] = useState<"entries" | "accounts">("entries");

  useEffect(() => {
    Promise.all([
      fetch("/api/ledger").then((r) => r.json()),
      fetch("/api/accounts").then((r) => r.json()),
    ]).then(([ledgerData, accData]) => {
      setEntries(ledgerData.entries ?? []);
      setAccounts(accData.accounts ?? []);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            General Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Immutable, balanced double-entry journal entries (Debits = Credits).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/exports/ledger?format=csv"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <a
            href="/api/exports/ledger?format=json"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          onClick={() => setTab("entries")}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === "entries"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Journal Entries ({entries.length})
        </button>
        <button
          onClick={() => setTab("accounts")}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === "accounts"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Chart of Accounts ({accounts.length})
        </button>
      </div>

      {tab === "entries" ? (
        entries.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <BookOpen className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No posted entries yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Approve an invoice in the Review Queue to post a balanced journal entry.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
                  <div>
                    <Link
                      href={`/review/${entry.invoice.id}`}
                      className="text-sm font-semibold text-slate-900 hover:underline"
                    >
                      {entry.description}
                    </Link>
                    <p className="text-xs font-mono text-slate-500">
                      {entry.entryDate.slice(0, 10)} · {entry.currency}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    Balanced
                  </span>
                </div>

                <table className="w-full text-sm">
                  <thead className="text-xs text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-2.5 text-left font-medium">Account</th>
                      <th className="px-5 py-2.5 text-right font-medium">Debit</th>
                      <th className="px-5 py-2.5 text-right font-medium">Credit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entry.lines.map((line) => (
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
            ))}
          </div>
        )
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="px-5 py-3 flex items-center justify-between text-sm"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                  {acc.code}
                </span>
                <span className="font-medium text-slate-900">{acc.name}</span>
              </div>
              <span className="text-xs capitalize text-slate-500">{acc.type}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
