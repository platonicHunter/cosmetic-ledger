"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { formatMMK, PAYMENT_METHODS } from "@/lib/constants";
import AdminAnnouncementBox from "@/components/admin/AdminAnnouncementBox";
import AdminAuditLogCard from "@/components/admin/AdminAuditLogCard";
import {
  Sparkles,
  Plus,
  ScanBarcode,
  ShoppingBag,
  Calendar,
  TrendingUp,
  Wallet,
  AlertTriangle,
  ArrowUpRight,
  Users,
  Truck,
  Tags,
  ShieldCheck,
} from "lucide-react";

export type AdminDashboardData = {
  userName: string;
  todayISO: string;
  activeShopsCount: number;
  totalShopsCount: number;
  categoryCount: number;
  thisMonthSaasRevenue: number;
  totalPaid: number;
  totalDue: number;
  receiptCount: number;
  channelTotals: Record<string, number>;
  expiringShops: {
    id: string;
    name: string;
    username: string;
    subscriptionEndsAt: string;
  }[];
  shops: {
    id: string;
    name: string;
    username: string;
  }[];
  activeAnnouncements: {
    id: string;
    targetUserId: string | null;
    targetShopName: string | null;
    message: string;
    type: string;
  }[];
  recentAuditLogs: {
    id: string;
    action: string;
    target: string;
    detail: string | null;
    createdAt: string;
  }[];
};

export type UserDashboardData = {
  userName: string;
  monthPrefix: string;
  todayOrderCount: number;
  todaySales: number;
  todayPaid: number;
  todayUnpaid: number;
  todayProfit: number;
  monthRevenue: number;
  monthPaid: number;
  monthUnpaid: number;
  monthGrossProfit: number;
  monthExpenseTotal: number;
  monthWriteOffLoss: number;
  monthNetProfit: number;
  channelCollections: Record<string, number>;
  totalCustomerReceivable: number;
  totalSupplierPayable: number;
  lowStockProducts: {
    id: string;
    name: string;
    unit: string;
    minStock: number;
    stock: number;
  }[];
};

export default function DashboardClient({
  role,
  adminData,
  userData,
}: {
  role: "ADMIN" | "USER";
  adminData?: AdminDashboardData;
  userData?: UserDashboardData;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  // =========================================================
  // ADMIN OVERVIEW
  // =========================================================
  if (role === "ADMIN" && adminData) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="rounded-3xl bg-linear-to-r from-[#191D2E] via-[#22192E] to-[#2B1729] border border-[#323A57] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[#111420]/80 border border-rose-500/35 text-rose-300">
              <Sparkles className="w-3.5 h-3.5" />
              {isMy ? "Admin ထိန်းချုပ်မှုစနစ်" : "Admin Control Console"}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {isMy
                ? `မင်္ဂလာပါ၊ ${adminData.userName}`
                : `Welcome back, ${adminData.userName}`}
            </h1>
            <p className="text-sm text-slate-300">
              {isMy
                ? "ဆိုင်အကောင့်များ၊ SaaS လစဉ်ကြေးဝင်ငွေနှင့် စနစ်မှတ်တမ်းများကို စီမံခန့်ခွဲပါ။"
                : "Manage shop accounts, SaaS subscription revenue, and system audit logs."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/categories"
              className="px-4 py-2.5 text-xs font-semibold rounded-2xl bg-[#171B2B] hover:bg-[#1F253B] text-slate-100 border border-[#2C334D] inline-flex items-center gap-1.5 transition-all"
            >
              <Tags className="w-4 h-4 text-rose-400" />
              <span>
                {isMy
                  ? `အမျိုးအစားများ (${adminData.categoryCount})`
                  : `Categories (${adminData.categoryCount})`}
              </span>
            </Link>
            <Link
              href="/admin/users"
              className="px-4 py-2.5 text-xs font-semibold rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 inline-flex items-center gap-1.5 transition-all"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isMy ? "ဆိုင်အကောင့်များ စီမံရန်" : "Manage Users"}</span>
            </Link>
          </div>
        </div>

        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-75">
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "အသုံးပြုနေသော ဆိုင်များ" : "Active Shop Accounts"}
            </p>
            <p className="text-2xl font-bold text-white mt-1">
              {adminData.activeShopsCount}{" "}
              <span className="text-xs font-normal text-slate-400">
                / {adminData.totalShopsCount}
              </span>
            </p>
          </div>
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "ယခုလ SaaS ဝင်ငွေ" : "This Month SaaS Revenue"}
            </p>
            <p className="font-mono text-xl font-bold text-sky-300 mt-1">
              {formatMMK(adminData.thisMonthSaasRevenue)}
            </p>
          </div>
          <div className="bg-[#171B2B] border border-emerald-500/35 rounded-2xl p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "ကောက်ခံရရှိပြီး စုစုပေါင်း" : "Total Fees Collected"}
            </p>
            <p className="font-mono text-xl font-bold text-emerald-300 mt-1">
              {formatMMK(adminData.totalPaid)}
            </p>
          </div>
          <div className="bg-[#171B2B] border border-amber-500/40 rounded-2xl p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "ကောက်ခံရန် ကျန်ငွေ" : "Outstanding Fees Due"}
            </p>
            <p className="font-mono text-xl font-bold text-amber-300 mt-1">
              {formatMMK(adminData.totalDue)}
            </p>
          </div>
        </div>

        {/* SaaS Revenue Breakdown & Expiring Soon */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fade-up delay-150">
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-white">
                {isMy
                  ? "ငွေပေးချေမှုနည်းလမ်းအလိုက် ဝင်ငွေ"
                  : "Revenue by Payment Channel"}
              </h2>
              <span className="text-xs text-slate-400">
                {isMy
                  ? `ပြေစာ ${adminData.receiptCount} စောင်`
                  : `${adminData.receiptCount} receipts`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {PAYMENT_METHODS.map((pm) => {
                const amount = adminData.channelTotals[pm.value] ?? 0;
                return (
                  <div
                    key={pm.value}
                    className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] space-y-1.5"
                  >
                    <span
                      className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${pm.badgeClass}`}
                    >
                      {pm.shortLabel}
                    </span>
                    <p className="font-mono font-bold text-base text-white">
                      {formatMMK(amount)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-white inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>
                  {isMy
                    ? `သက်တမ်းကုန်ခါနီးနှင့် ရက်လွန်ဆိုင်များ (${adminData.expiringShops.length})`
                    : `Expiring Soon & Overdue (${adminData.expiringShops.length})`}
                </span>
              </h2>
              <Link
                href="/admin/users"
                className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
              >
                {isMy ? "သက်တမ်းတိုးရန်" : "Renew"}{" "}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {adminData.expiringShops.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#0F121D] border border-[#262C42] text-center">
                <p className="text-xs text-slate-400">
                  {isMy
                    ? "ဆိုင်အားလုံး သက်တမ်း ၇ ရက်အထက် ကျန်ရှိနေပါသေးသည်။"
                    : "All active shops have more than 7 days remaining."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {adminData.expiringShops.slice(0, 5).map((shop) => {
                  const isOverdue =
                    shop.subscriptionEndsAt < adminData.todayISO;
                  return (
                    <div
                      key={shop.id}
                      className="px-4 py-3 rounded-2xl bg-[#0F121D] border border-[#262C42] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-sm text-white">
                          {shop.name}
                        </p>
                        <p className="text-xs font-mono text-slate-400">
                          @{shop.username}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                          isOverdue
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        }`}
                      >
                        {isOverdue
                          ? isMy
                            ? "သက်တမ်းကုန်: "
                            : "Expired: "
                          : isMy
                            ? "ကုန်ဆုံးရက်: "
                            : "Expires: "}
                        {shop.subscriptionEndsAt}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Shop-Specific & Broadcast Announcement Box */}
        <AdminAnnouncementBox
          shops={adminData.shops}
          activeAnnouncements={adminData.activeAnnouncements.map((a) => ({
            id: a.id,
            targetUserId: a.targetUserId,
            targetShopName:
              a.targetShopName ?? (isMy ? "ဆိုင်အားလုံး" : "All Shops"),
            message: a.message,
            type: a.type,
          }))}
        />

        {/* Admin Audit Log */}
        <AdminAuditLogCard logs={adminData.recentAuditLogs} />
      </div>
    );
  }

  // =========================================================
  // USER WORKSPACE DASHBOARD
  // =========================================================
  if (!userData) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-3xl bg-linear-to-r from-[#191D2E] via-[#22192E] to-[#2B1729] border border-[#323A57] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[#111420]/80 border border-rose-500/35 text-rose-300">
            <Sparkles className="w-3.5 h-3.5" />
            {isMy
              ? `ဆိုင်လုပ်ငန်းခွင် • ${userData.monthPrefix}`
              : `Shop Workspace • ${userData.monthPrefix}`}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {isMy
              ? `မင်္ဂလာပါ၊ ${userData.userName}`
              : `Welcome back, ${userData.userName}`}
          </h1>
          <p className="text-sm text-slate-300">
            {isMy
              ? "ယနေ့နှင့် လစဉ် အရောင်းဝင်ငွေ၊ ရရန်/ပေးရန် အကြွေးစာရင်းနှင့် အသားတင်အမြတ် ခြုံငုံချက်။"
              : "Live sales revenue, collected vs. credit balances, and net profit overview."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href="/pos"
            className="px-4 py-3 text-sm font-semibold rounded-2xl bg-[#171B2B] hover:bg-[#232940] text-slate-100 border border-[#2C334D] inline-flex items-center gap-2 transition-all"
          >
            <ScanBarcode className="w-4 h-4 text-rose-400" />
            <span>{isMy ? "POS ကောင်တာ" : "POS Counter"}</span>
          </Link>

          <Link
            href="/sales"
            className="px-5 py-3 text-sm font-semibold rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 shadow-lg shadow-rose-950/60 inline-flex items-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isMy ? "အရောင်းမှတ်တမ်းတင်မည်" : "Record Sale"}</span>
          </Link>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              {isMy
                ? `ယနေ့ အရောင်း (${userData.todayOrderCount} ကြိမ်)`
                : `Today's Sales (${userData.todayOrderCount})`}
            </span>
            <ShoppingBag className="w-4 h-4 text-rose-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-white">
            {formatMMK(userData.todaySales)}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
            <span className="text-emerald-400">
              {isMy ? "လက်ငင်းရ" : "Paid"}: {formatMMK(userData.todayPaid)}
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-amber-300">
              {isMy ? "အကြွေးကျန်" : "Due"}: {formatMMK(userData.todayUnpaid)}
            </span>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{isMy ? "ယခုလ အရောင်းဝင်ငွေ" : "Monthly Revenue"}</span>
            <Calendar className="w-4 h-4 text-sky-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-white">
            {formatMMK(userData.monthRevenue)}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
            <span className="text-emerald-400">
              {isMy ? "ရရှိပြီး" : "Collected"}: {formatMMK(userData.monthPaid)}
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-amber-300">
              {isMy ? "ကျန်ငွေ" : "Unpaid"}: {formatMMK(userData.monthUnpaid)}
            </span>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{isMy ? "အကြမ်းဖျင်း အမြတ်ငွေ" : "Gross Profit"}</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p
            className={`font-mono text-2xl font-bold ${
              userData.monthGrossProfit >= 0
                ? "text-emerald-400"
                : "text-rose-400"
            }`}
          >
            {formatMMK(userData.monthGrossProfit)}
          </p>
          <p className="text-[11px] font-mono text-slate-400">
            {isMy ? "ယနေ့အမြတ်" : "Today"}:{" "}
            {userData.todayProfit >= 0 ? "+" : ""}
            {formatMMK(userData.todayProfit)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-emerald-500/45 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-emerald-300">
            <span>{isMy ? "အသားတင် အမြတ်ငွေ" : "Net Profit"}</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <p
            className={`font-mono text-2xl font-bold ${
              userData.monthNetProfit >= 0
                ? "text-emerald-400"
                : "text-rose-400"
            }`}
          >
            {userData.monthNetProfit >= 0 ? "+" : ""}
            {formatMMK(userData.monthNetProfit)}
          </p>
          <p className="text-[11px] font-mono text-slate-400">
            {isMy ? "စရိတ်" : "Exp"}: -{formatMMK(userData.monthExpenseTotal)} •{" "}
            {isMy ? "ဆုံးရှုံး" : "Write-off"}: -
            {formatMMK(userData.monthWriteOffLoss)}
          </p>
        </div>
      </div>

      {/* Receivable & Payable Quick Ledger Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 animate-fade-up delay-150">
        <Link
          href="/customers"
          className="bg-[#171B2B] hover:bg-[#1C2134] border border-amber-500/40 rounded-2xl p-4 flex items-center justify-between transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">
                {isMy ? "ဝယ်သူများထံမှ ရရန်ကျန်ငွေ" : "Customer Receivables"}
              </p>
              <p className="font-mono text-lg font-bold text-amber-300 mt-0.5">
                {formatMMK(userData.totalCustomerReceivable)}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1">
            {isMy ? "စာရင်းကြည့်ရန်" : "Customers"}{" "}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          href="/suppliers"
          className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/45 rounded-2xl p-4 flex items-center justify-between transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">
                {isMy
                  ? "ပစ္စည်းသွင်းသူများသို့ ပေးရန်ကျန်ငွေ"
                  : "Supplier Payables"}
              </p>
              <p className="font-mono text-lg font-bold text-rose-300 mt-0.5">
                {formatMMK(userData.totalSupplierPayable)}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-rose-300 inline-flex items-center gap-1">
            {isMy ? "စာရင်းကြည့်ရန်" : "Suppliers"}{" "}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </div>

      {/* Bottom Two-Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fade-up delay-225">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-white">
              {isMy
                ? "လစဉ် ငွေကောက်ခံရရှိမှုနှင့် အကြွေး"
                : "Monthly Collections & Credit"}
            </h2>
            <Link
              href="/cashbook"
              className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
            >
              {isMy ? "ငွေစာရင်း" : "Cashbook"}{" "}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {PAYMENT_METHODS.map((pm) => {
              const collected = userData.channelCollections[pm.value] ?? 0;
              return (
                <div
                  key={pm.value}
                  className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] space-y-1.5"
                >
                  <span
                    className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${pm.badgeClass}`}
                  >
                    {pm.shortLabel}
                  </span>
                  <p className="font-mono font-bold text-base text-white">
                    {formatMMK(collected)}
                  </p>
                </div>
              );
            })}

            <div className="col-span-2 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex items-center justify-between">
              <div>
                <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  {isMy
                    ? "မရရှိသေးသော အကြွေးလက်ကျန်"
                    : "Unpaid Credit Balance"}
                </span>
                <p className="text-[11px] text-slate-400 mt-1">
                  {isMy
                    ? "ယခုလ အရောင်းစာရင်းများမှ ရရန်ကျန်ရှိနေသော အကြွေးငွေ"
                    : "Outstanding credit balance from this month's sales"}
                </p>
              </div>
              <p className="font-mono font-bold text-lg text-amber-300">
                {formatMMK(userData.monthUnpaid)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-white inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>
                {isMy
                  ? `လက်ကျန်နည်း ပစ္စည်းသတိပေးချက် (${userData.lowStockProducts.length})`
                  : `Low Stock Alerts (${userData.lowStockProducts.length})`}
              </span>
            </h2>
            <Link
              href="/products"
              className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
            >
              {isMy ? "ကုန်ပစ္စည်းစာရင်း" : "Inventory"}{" "}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {userData.lowStockProducts.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#0F121D] border border-[#262C42] text-center">
              <p className="text-xs text-slate-400">
                {isMy
                  ? "ကုန်ပစ္စည်းအားလုံး သတ်မှတ်လက်ကျန်အရေအတွက်အထက် ရှိနေပါသည်။"
                  : "All products are stocked above their minimum threshold."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {userData.lowStockProducts.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-3 rounded-2xl bg-[#0F121D] border border-[#262C42] flex items-center justify-between gap-3"
                >
                  <span className="font-semibold text-sm text-slate-100 truncate">
                    {p.name}
                  </span>
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
                      p.stock <= 0
                        ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                        : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                    }`}
                  >
                    {isMy
                      ? `${p.stock} ${p.unit} ကျန်`
                      : `${p.stock} ${p.unit} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}