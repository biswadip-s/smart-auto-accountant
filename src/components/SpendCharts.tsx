"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

interface SpendChartsProps {
  currency: string;
  monthlyTrend: Array<{ month: string; amount: number }>;
  byCategory: Array<{ name: string; value: number }>;
}

export function SpendCharts({
  currency,
  monthlyTrend,
  byCategory,
}: SpendChartsProps) {
  const formatMoney = (val: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(val);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Monthly Spend ({currency})
            </h2>
            <p className="text-xs text-slate-500">
              Verified & pending expenses grouped by invoice month
            </p>
          </div>
        </div>
        <div className="h-64 w-full">
          {monthlyTrend.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-400">
              No spend data for {currency} yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyTrend}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatMoney(Number(value))}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="amount"
                  fill="#0F172A"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-1">
          By Expense Category
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Chart of Accounts breakdown ({currency})
        </p>
        <div className="space-y-3">
          {byCategory.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No categories yet
            </p>
          ) : (
            (() => {
              const maxVal = Math.max(...byCategory.map((c) => c.value), 1);
              return byCategory.map((cat) => {
                const pct = Math.round((cat.value / maxVal) * 100);
                return (
                  <div key={cat.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 truncate pr-2">
                        {cat.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-900 font-medium">
                        {formatMoney(cat.value)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-slate-800 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              });
            })()
          )}
        </div>
      </div>
    </div>
  );
}
