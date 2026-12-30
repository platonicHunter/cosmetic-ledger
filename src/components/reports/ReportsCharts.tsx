"use client";

import { useSyncExternalStore } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useLanguage } from "@/lib/i18n";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import { TrendingUp, PieChart as PieChartIcon, BarChart3 } from "lucide-react";

export type DailyTrendPoint = {
  date: string;
  sales: number;
  profit: number;
  expenses: number;
  orderCount: number;
};

export type ChannelChartItem = {
  method: PaymentMethodValue;
  label: string;
  badgeClass: string;
  amount: number;
};

export type TopProductChartItem = {
  productId: string;
  name: string;
  unit: string;
  qtySold: number;
  revenue: number;
  profit: number;
};

type TooltipPayloadItem = {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
  payload?: {
    date?: string;
    orderCount?: number;
    fullName?: string;
    qtySold?: number;
    unit?: string;
    label?: string;
    fill?: string;
  };
};

type CustomTooltipProps = {
  active?: boolean;
  label?: string | number;
  payload?: readonly TooltipPayloadItem[];
};

const CHANNEL_COLORS: Record<PaymentMethodValue, string> = {
  CASH: "#10b981",
  KPAY: "#0ea5e9",
  WAVEPAY: "#f59e0b",
  AYAPAY: "#f43f5e",
};

const emptySubscribe = () => () => {};
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function formatCompactMMK(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    const scaled = abs / 1_000_000;
    return `${sign}${Number.isInteger(scaled) ? scaled.toFixed(0) : scaled.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${Math.round(value)}`;
}

function formatShortDay(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const dt = new Date(`${iso}T12:00:00+06:30`);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Yangon",
    day: "2-digit",
    month: "short",
  }).format(dt);
}

function TrendTooltip({
  active,
  payload,
  isMy,
}: CustomTooltipProps & { isMy: boolean }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  const dateLabel = row?.date ? formatShortDay(row.date) : "";

  return (
    <div className="rounded-2xl bg-[#0E111B]/95 border border-[#323B59] px-3.5 py-2.5 shadow-2xl text-xs space-y-1.5 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-4 border-b border-[#252B42] pb-1">
        <span className="font-bold text-white">{dateLabel}</span>
        {typeof row?.orderCount === "number" && (
          <span className="font-mono text-[10px] text-slate-400">
            {row.orderCount} {isMy ? "ဘောင်ချာ" : "orders"}
          </span>
        )}
      </div>
      {payload.map((entry, idx) => (
        <div
          key={`${entry.dataKey ?? idx}`}
          className="flex items-center justify-between gap-4"
        >
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color || "#f43f5e" }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-white">
            {formatMMK(Number(entry.value ?? 0))}
          </span>
        </div>
      ))}
    </div>
  );
}

function DonutTooltip({
  active,
  payload,
  totalPositive,
}: CustomTooltipProps & { totalPositive: number }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const val = Number(item?.value ?? 0);
  const pct = totalPositive > 0 ? Math.round((val / totalPositive) * 100) : 0;

  return (
    <div className="rounded-2xl bg-[#0E111B]/95 border border-[#323B59] px-3.5 py-2 shadow-2xl text-xs space-y-0.5 backdrop-blur-sm">
      <p className="font-bold text-white inline-flex items-center gap-1.5">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: item?.payload?.fill || "#f43f5e" }}
        />
        {item?.name}
      </p>
      <p className="font-mono font-semibold text-slate-200">
        {formatMMK(val)}{" "}
        <span className="text-slate-400 font-normal">({pct}%)</span>
      </p>
    </div>
  );
}

function BarTooltip({
  active,
  payload,
  isMy,
}: CustomTooltipProps & { isMy: boolean }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;

  return (
    <div className="rounded-2xl bg-[#0E111B]/95 border border-[#323B59] px-3.5 py-2.5 shadow-2xl text-xs space-y-1.5 max-w-60 backdrop-blur-sm">
      <div className="border-b border-[#252B42] pb-1">
        <p className="font-bold text-white leading-snug">{row?.fullName}</p>
        {typeof row?.qtySold === "number" && (
          <p className="font-mono text-[10px] text-slate-400 mt-0.5">
            {isMy ? "ရောင်းရ" : "Sold"}: {row.qtySold} {row.unit || "pcs"}
          </p>
        )}
      </div>
      {payload.map((entry, idx) => (
        <div
          key={`${entry.dataKey ?? idx}`}
          className="flex items-center justify-between gap-4"
        >
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color || "#f43f5e" }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-white">
            {formatMMK(Number(entry.value ?? 0))}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ReportsOverviewCharts({
  dailySeries,
  channels,
}: {
  dailySeries: DailyTrendPoint[];
  channels: ChannelChartItem[];
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";
  const isClient = useIsClient();

  const hasTrendActivity = dailySeries.some(
    (d) => d.sales > 0 || d.profit !== 0 || d.expenses > 0,
  );
  const showDots = dailySeries.length <= 14;

  const donutData = channels
    .filter((c) => c.amount > 0)
    .map((c) => ({
      method: c.method,
      label: c.label,
      amount: c.amount,
      fill: CHANNEL_COLORS[c.method],
    }));

  const totalPositive = donutData.reduce((s, d) => s + d.amount, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-fade-up delay-150">
      {/* Daily Sales / Profit / Expense Area Chart */}
      <div className="lg:col-span-8 bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-bold text-base text-white inline-flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-rose-400" />
            <span>
              {isMy
                ? "နေ့စဉ် အရောင်းနှင့် အမြတ် အတက်အကျ"
                : "Daily Sales & Profit Trend"}
            </span>
          </h2>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              {isMy ? "ရောင်းရငွေ" : "Sales"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              {isMy ? "အကြမ်းဖျင်းအမြတ်" : "Gross Profit"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              {isMy ? "အသုံးစရိတ်" : "Expenses"}
            </span>
          </div>
        </div>

        {!hasTrendActivity ? (
          <div className="h-64 rounded-2xl bg-[#0F121D] border border-[#252B42] flex items-center justify-center p-4 text-center">
            <p className="text-xs text-slate-400">
              {isMy
                ? "ရွေးချယ်ထားသော ကာလအတွင်း ဂရပ်ပြသရန် အရောင်း/အသုံးစရိတ် မှတ်တမ်း မရှိသေးပါ။"
                : "No sales or expense records in this range to plot."}
            </p>
          </div>
        ) : !isClient ? (
          <div className="h-64 rounded-2xl bg-[#0F121D] border border-[#252B42] animate-pulse" />
        ) : (
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={dailySeries}
                margin={{ top: 8, right: 8, left: -6, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#252B42"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDay}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#262C42" }}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  tickFormatter={formatCompactMMK}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip content={<TrendTooltip isMy={isMy} />} />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name={isMy ? "ရောင်းရငွေ" : "Sales"}
                  stroke="#f43f5e"
                  strokeWidth={2.2}
                  fill="url(#salesFill)"
                  dot={showDots ? { r: 3, fill: "#f43f5e", strokeWidth: 0 } : false}
                  activeDot={{ r: 5 }}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name={isMy ? "အကြမ်းဖျင်းအမြတ်" : "Gross Profit"}
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#profitFill)"
                  dot={showDots ? { r: 3, fill: "#10b981", strokeWidth: 0 } : false}
                  activeDot={{ r: 5 }}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name={isMy ? "အသုံးစရိတ်" : "Expenses"}
                  stroke="#f59e0b"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                  fill="transparent"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Payment Channel Donut Chart */}
      <div className="lg:col-span-4 bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 flex flex-col justify-between gap-3">
        <h2 className="font-bold text-base text-white inline-flex items-center gap-2">
          <PieChartIcon className="w-4 h-4 text-sky-400" />
          <span>
            {isMy ? "ငွေကောက်ခံမှု အချိုးအစား" : "Payment Channel Mix"}
          </span>
        </h2>

        {donutData.length === 0 ? (
          <div className="h-52 rounded-2xl bg-[#0F121D] border border-[#252B42] flex items-center justify-center p-4 text-center">
            <p className="text-xs text-slate-400">
              {isMy
                ? "ဤကာလအတွင်း ငွေဝင်မှတ်တမ်း မရှိသေးပါ။"
                : "No positive collections in this period."}
            </p>
          </div>
        ) : !isClient ? (
          <div className="h-52 rounded-2xl bg-[#0F121D] border border-[#252B42] animate-pulse" />
        ) : (
          <div className="relative h-52 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="amount"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius="62%"
                  outerRadius="88%"
                  paddingAngle={3}
                  stroke="none"
                />
                <Tooltip
                  content={<DonutTooltip totalPositive={totalPositive} />}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[10px] text-slate-400">
                {isMy ? "စုစုပေါင်း" : "Total"}
              </span>
              <span className="font-mono text-sm font-bold text-white leading-tight mt-0.5">
                {formatCompactMMK(totalPositive)}
              </span>
              <span className="text-[10px] text-slate-500">Ks</span>
            </div>
          </div>
        )}

        {/* Channel Legend with % */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 border-t border-[#252B42] text-xs">
          {channels.map((ch) => {
            const pct =
              totalPositive > 0 && ch.amount > 0
                ? Math.round((ch.amount / totalPositive) * 100)
                : 0;
            return (
              <div
                key={ch.method}
                className="flex items-center justify-between gap-1 min-w-0"
              >
                <span className="inline-flex items-center gap-1.5 text-slate-300 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: CHANNEL_COLORS[ch.method] }}
                  />
                  <span className="truncate">{ch.label}</span>
                </span>
                <span className="font-mono text-[11px] font-semibold text-slate-400 shrink-0">
                  {pct}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function TopProductsBarChart({
  products,
}: {
  products: TopProductChartItem[];
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";
  const isClient = useIsClient();

  if (products.length === 0) return null;

  const chartData = products.slice(0, 8).map((p) => ({
    shortName: p.name.length > 16 ? `${p.name.slice(0, 15)}…` : p.name,
    fullName: p.name,
    qtySold: p.qtySold,
    unit: p.unit,
    revenue: p.revenue,
    profit: p.profit,
  }));

  const chartHeight = Math.max(200, chartData.length * 40);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
          <span>
            {isMy ? "ရောင်းရငွေ နှင့် အမြတ် နှိုင်းယှဉ်ချက်" : "Revenue vs. Profit"}
          </span>
        </span>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            {isMy ? "ရောင်းရ" : "Sales"}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {isMy ? "အမြတ်" : "Profit"}
          </span>
        </div>
      </div>

      {!isClient ? (
        <div
          style={{ height: chartHeight }}
          className="w-full rounded-2xl bg-[#0F121D] border border-[#252B42] animate-pulse"
        />
      ) : (
        <div style={{ height: chartHeight }} className="w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
              barGap={2}
            >
              <CartesianGrid
                stroke="#252B42"
                strokeDasharray="3 3"
                horizontal={false}
              />
              <XAxis
                type="number"
                tickFormatter={formatCompactMMK}
                tick={{ fill: "#94a3b8", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={108}
                tick={{ fill: "#cbd5e1", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.03)" }}
                content={<BarTooltip isMy={isMy} />}
              />
              <Bar
                dataKey="revenue"
                name={isMy ? "ရောင်းရငွေ" : "Revenue"}
                fill="#f43f5e"
                radius={[0, 6, 6, 0]}
                maxBarSize={14}
              />
              <Bar
                dataKey="profit"
                name={isMy ? "အမြတ်ငွေ" : "Profit"}
                fill="#10b981"
                radius={[0, 6, 6, 0]}
                maxBarSize={14}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}