"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n";
import DatePicker from "@/components/shared/DatePicker";
import {
  ReportsOverviewCharts,
  TopProductsBarChart,
  type DailyTrendPoint,
} from "@/components/reports/ReportsCharts";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Loader2,
  Receipt,
  Package,
  Wallet,
} from "lucide-react";

export type PnLReportData = {
  fromDate: string;
  toDate: string;
  todayISO: string;
  orderCount: number;
  grossProductSales: number;
  totalDiscount: number;
  netProductRevenue: number;
  totalDeliveryFee: number;
  totalBilled: number;
  totalCollectedOnOrders: number;
  totalUnpaidDue: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  totalExpenses: number;
  totalWriteOffLoss: number;
  netProfit: number;
  channels: {
    method: PaymentMethodValue;
    label: string;
    badgeClass: string;
    amount: number;
  }[];
  dailySeries: DailyTrendPoint[];
  topProducts: {
    productId: string;
    name: string;
    unit: string;
    qtySold: number;
    revenue: number;
    profit: number;
  }[];
  expenseItems: {
    id: string;
    date: string;
    title: string;
    amount: number;
    paymentMethod: string;
  }[];
};

function formatSignedMMK(amount: number): string {
  if (amount === 0) return formatMMK(0);
  return amount > 0
    ? `+${formatMMK(amount)}`
    : `-${formatMMK(Math.abs(amount))}`;
}

function formatDeductionMMK(amount: number): string {
  if (amount <= 0) return formatMMK(0);
  return `-${formatMMK(amount)}`;
}

function getPresetRange(
  preset: "TODAY" | "7D" | "THIS_MONTH" | "LAST_MONTH",
  todayISO: string,
): { from: string; to: string } {
  const [y, m, d] = todayISO.split("-").map(Number);

  if (preset === "TODAY") {
    return { from: todayISO, to: todayISO };
  }

  if (preset === "7D") {
    const dt = new Date(Date.UTC(y, m - 1, d - 6));
    const from = dt.toISOString().slice(0, 10);
    return { from, to: todayISO };
  }

  if (preset === "LAST_MONTH") {
    const firstOfLast = new Date(Date.UTC(y, m - 2, 1));
    const lastOfLast = new Date(Date.UTC(y, m - 1, 0));
    return {
      from: firstOfLast.toISOString().slice(0, 10),
      to: lastOfLast.toISOString().slice(0, 10),
    };
  }

  return { from: `${todayISO.slice(0, 7)}-01`, to: todayISO };
}

export default function ReportsClient({ report }: { report: PnLReportData }) {
  const router = useRouter();
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [from, setFrom] = useState(report.fromDate);
  const [to, setTo] = useState(report.toDate);
  const [isPending, startTransition] = useTransition();

  function applyRange(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    startTransition(() => {
      router.push(`/reports?from=${nextFrom}&to=${nextTo}`);
    });
  }

  const isProfit = report.netProfit >= 0;

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-8">
      {/* Header */}
      <div className="animate-fade-up">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          {isMy ? "အရှုံး / အမြတ် အစီရင်ခံစာ" : "Profit & Loss Report"}
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          {isMy
            ? "ရက်စွဲအလိုက် ဝင်ငွေဂရပ်၊ အသုံးစရိတ်နှင့် ရောင်းအားအကောင်းဆုံး ကုန်ပစ္စည်းစာရင်း"
            : "Date-range trends, income statement, expenses, and product performance"}
        </p>
      </div>

      {/* Preset & Date Range Bar */}
      <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-4 space-y-3 animate-fade-up delay-75">
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: "TODAY", label: isMy ? "ယနေ့" : "Today" },
              { id: "7D", label: isMy ? "၇ ရက်" : "7 Days" },
              { id: "THIS_MONTH", label: isMy ? "ယခုလ" : "This Month" },
              { id: "LAST_MONTH", label: isMy ? "ပြီးခဲ့သည့်လ" : "Last Month" },
            ] as const
          ).map((p) => {
            const range = getPresetRange(p.id, report.todayISO);
            const active =
              report.fromDate === range.from && report.toDate === range.to;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isPending}
                onClick={() => applyRange(range.from, range.to)}
                className={`py-2 px-1.5 rounded-xl text-[11px] sm:text-xs font-semibold border transition-all ${
                  active
                    ? "bg-rose-500/20 text-rose-200 border-rose-500/50"
                    : "bg-[#0E111B] text-slate-400 border-[#282F47] hover:text-slate-200"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end">
          <div className="col-span-1 sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              {isMy ? "စတင်ရက်စွဲ" : "From Date"}
            </label>
            <DatePicker value={from} onChange={setFrom} />
          </div>

          <div className="col-span-1 sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              {isMy ? "ကုန်ဆုံးရက်စွဲ" : "To Date"}
            </label>
            <DatePicker value={to} onChange={setTo} />
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={() => applyRange(from, to)}
            className="col-span-2 sm:col-span-1 w-full h-10 px-4 rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <BarChart3 className="w-4 h-4" />
            )}
            <span>{isMy ? "စာရင်းကြည့်မည်" : "View Report"}</span>
          </button>
        </div>
      </div>

      {/* Hero Net Profit Card */}
      <div
        className={`rounded-3xl border p-5 sm:p-6 flex items-center justify-between gap-4 animate-fade-up delay-150 ${
          isProfit
            ? "bg-linear-to-r from-[#132524] via-[#171B2B] to-[#171B2B] border-emerald-500/45"
            : "bg-linear-to-r from-[#2A1522] via-[#171B2B] to-[#171B2B] border-rose-500/45"
        }`}
      >
        <div className="space-y-1">
          <p className="text-xs text-slate-300">
            {isMy ? "အသားတင် အမြတ်ငွေ" : "Net Profit"} (
            {formatDateShort(report.fromDate)} – {formatDateShort(report.toDate)}
            )
          </p>
          <p
            className={`font-mono text-2xl sm:text-3xl font-bold ${
              isProfit ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {formatSignedMMK(report.netProfit)}
          </p>
          <p className="text-xs text-slate-400">
            {isMy
              ? `အရောင်းဘောင်ချာ ${report.orderCount} စောင် • အမြတ်ရာခိုင်နှုန်း: `
              : `${report.orderCount} sales orders • Gross Margin: `}
            <span className="font-mono font-semibold text-slate-200">
              {report.grossMarginPct}%
            </span>
          </p>
        </div>

        <div
          className={`p-3 rounded-2xl border shrink-0 ${
            isProfit
              ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-400"
              : "bg-rose-500/15 border-rose-500/35 text-rose-400"
          }`}
        >
          {isProfit ? (
            <TrendingUp className="w-6 h-6" />
          ) : (
            <TrendingDown className="w-6 h-6" />
          )}
        </div>
      </div>

      {/* Charts: Daily Trend (Area) + Payment Channel Share (Donut) */}
      <ReportsOverviewCharts
        dailySeries={report.dailySeries}
        channels={report.channels}
      />

      {/* Detailed P&L Statement Card */}
      <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3 animate-fade-up delay-225">
        <h2 className="font-bold text-base text-white pb-2 border-b border-[#252B42]">
          {isMy ? "အရှုံး / အမြတ် ရှင်းတမ်း" : "Income Statement"}
        </h2>

        <div className="space-y-2.5 text-xs sm:text-sm">
          <div className="flex justify-between text-slate-300">
            <span>
              {isMy ? "ကုန်ပစ္စည်း ရောင်းရငွေ စုစုပေါင်း" : "Gross Product Sales"}
            </span>
            <span className="font-mono font-semibold text-white">
              {formatMMK(report.grossProductSales)}
            </span>
          </div>

          {report.totalDiscount > 0 && (
            <div className="flex justify-between text-rose-300">
              <span>{isMy ? "နုတ်: လျှော့ဈေး" : "Less: Discounts"}</span>
              <span className="font-mono">
                {formatDeductionMMK(report.totalDiscount)}
              </span>
            </div>
          )}

          <div className="flex justify-between text-slate-200 font-semibold pt-1 border-t border-[#22283E]">
            <span>
              {isMy ? "အသားတင် ပစ္စည်းရောင်းရငွေ" : "Net Product Revenue"}
            </span>
            <span className="font-mono">
              {formatMMK(report.netProductRevenue)}
            </span>
          </div>

          <div className="flex justify-between text-rose-300">
            <span>
              {isMy ? "နုတ်: ရောင်းကုန်အရင်းတန်ဖိုး" : "Less: Cost of Goods Sold"}
            </span>
            <span className="font-mono">
              {formatDeductionMMK(report.totalCogs)}
            </span>
          </div>

          <div className="flex justify-between font-bold text-emerald-300 py-2 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
            <span>{isMy ? "အကြမ်းဖျင်း အမြတ်ငွေ" : "Gross Profit"}</span>
            <span className="font-mono">
              {formatSignedMMK(report.grossProfit)}
            </span>
          </div>

          <div className="flex justify-between text-rose-300">
            <span>
              {isMy ? "နုတ်: ဆိုင်အသုံးစရိတ်များ" : "Less: Shop Expenses"}
            </span>
            <span className="font-mono">
              {formatDeductionMMK(report.totalExpenses)}
            </span>
          </div>

          <div className="flex justify-between text-rose-300">
            <span>
              {isMy
                ? "နုတ်: ပျက်စီး / ရက်လွန် ဆုံးရှုံးမှု"
                : "Less: Damaged / Expired Loss"}
            </span>
            <span className="font-mono">
              {formatDeductionMMK(report.totalWriteOffLoss)}
            </span>
          </div>

          <div
            className={`flex justify-between font-bold text-base py-2.5 px-3.5 rounded-2xl border ${
              isProfit
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                : "bg-rose-500/15 text-rose-300 border-rose-500/40"
            }`}
          >
            <span>{isMy ? "အသားတင် အမြတ်ငွေ" : "NET PROFIT"}</span>
            <span className="font-mono">
              {formatSignedMMK(report.netProfit)}
            </span>
          </div>

          {/* Billing & Cash Reconciliation */}
          <div className="pt-3 border-t border-[#252B42] space-y-2.5">
            <div className="flex justify-between text-xs text-slate-300 px-1">
              <span>
                {isMy
                  ? "ဘောင်ချာ စုစုပေါင်း (ပစ္စည်း + ပို့ခ)"
                  : "Total Billed (Product + Delivery)"}
              </span>
              <span className="font-mono font-bold text-white">
                {formatMMK(report.totalBilled)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#242A40]">
                <p className="text-[10px] text-slate-400">
                  {isMy ? "လက်ငင်းရငွေ" : "Paid on Orders"}
                </p>
                <p className="font-mono text-xs sm:text-sm font-bold text-emerald-300 mt-0.5">
                  {formatMMK(report.totalCollectedOnOrders)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#242A40]">
                <p className="text-[10px] text-slate-400">
                  {isMy ? "အကြွေးကျန်ငွေ" : "Unpaid Credit"}
                </p>
                <p className="font-mono text-xs sm:text-sm font-bold text-amber-300 mt-0.5">
                  {formatMMK(report.totalUnpaidDue)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#242A40]">
                <p className="text-[10px] text-slate-400">
                  {isMy ? "ပို့ဆောင်ခ" : "Delivery Fees"}
                </p>
                <p className="font-mono text-xs sm:text-sm font-bold text-sky-300 mt-0.5">
                  {formatMMK(report.totalDeliveryFee)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Two Columns: Collections & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Collections by Wallet */}
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3.5">
          <h2 className="font-bold text-base text-white inline-flex items-center gap-2">
            <Wallet className="w-4 h-4 text-rose-400" />
            <span>
              {isMy ? "ကာလအတွင်း ငွေကောက်ခံရရှိမှု" : "Collections in Period"}
            </span>
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {report.channels.map((ch) => (
              <div
                key={ch.method}
                className="p-3 rounded-2xl bg-[#0F121D] border border-[#252B42] space-y-1"
              >
                <span
                  className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md border ${ch.badgeClass}`}
                >
                  {ch.label}
                </span>
                <p className="font-mono font-bold text-sm text-white">
                  {formatMMK(ch.amount)}
                </p>
              </div>
            ))}
          </div>

          {report.expenseItems.length > 0 && (
            <div className="pt-2 border-t border-[#252B42] space-y-2">
              <p className="text-xs font-semibold text-slate-400 inline-flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-rose-400" />
                <span>
                  {isMy ? "ကာလအတွင်း အသုံးစရိတ်များ" : "Expenses in Period"}
                </span>
              </p>
              {report.expenseItems.slice(0, 5).map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between text-xs text-slate-300"
                >
                  <span className="truncate">{ex.title}</span>
                  <span className="font-mono text-rose-300 shrink-0">
                    {formatDeductionMMK(ex.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Selling Products (Bar Chart + Ranked List) */}
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
          <h2 className="font-bold text-base text-white inline-flex items-center gap-2">
            <Package className="w-4 h-4 text-emerald-400" />
            <span>
              {isMy ? "ရောင်းအားအကောင်းဆုံး ကုန်ပစ္စည်းများ" : "Top Selling Products"}
            </span>
          </h2>

          {report.topProducts.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              {isMy
                ? "ဤကာလအတွင်း ကုန်ပစ္စည်း အရောင်းမှတ်တမ်း မရှိပါ။"
                : "No product sales recorded in this date range."}
            </p>
          ) : (
            <>
              <TopProductsBarChart products={report.topProducts} />

              <div className="space-y-2 pt-3 border-t border-[#252B42]">
                {report.topProducts.map((tp, idx) => (
                  <div
                    key={tp.productId}
                    className="p-3 rounded-2xl bg-[#0F121D] border border-[#252B42] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-xs sm:text-sm text-white truncate">
                        <span className="font-mono text-slate-500 mr-1.5">
                          #{idx + 1}
                        </span>
                        {tp.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {isMy ? "ရောင်းရ" : "Sold"}: {tp.qtySold} {tp.unit} •{" "}
                        {isMy ? "ဝင်ငွေ" : "Sales"}: {formatMMK(tp.revenue)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-slate-400">
                        {isMy ? "အမြတ်" : "Profit"}
                      </p>
                      <p
                        className={`font-mono text-xs font-bold ${
                          tp.profit >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {formatSignedMMK(tp.profit)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}