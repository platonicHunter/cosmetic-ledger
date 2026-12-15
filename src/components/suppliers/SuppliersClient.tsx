"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { toggleArchiveSupplierAction } from "@/actions/supplier.actions";
import { useLanguage } from "@/lib/i18n";
import { formatMMK } from "@/lib/constants";
import AddSupplierDrawer from "./AddSupplierDrawer";
import SupplierPaymentDrawer from "./SupplierPaymentDrawer";
import {
  Truck,
  Plus,
  Search,
  Phone,
  ArrowUpRight,
  Wallet,
  Archive,
  RotateCcw,
} from "lucide-react";

export type SupplierSummary = {
  id: string;
  name: string;
  phone: string | null;
  openingBalance: number;
  note: string | null;
  isArchived: boolean;
  totalPurchased: number;
  totalPaid: number;
  balanceDue: number;
};

export default function SuppliersClient({
  suppliers,
  todayISO,
}: {
  suppliers: SupplierSummary[];
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<SupplierSummary | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeSuppliers = suppliers.filter((s) => !s.isArchived);
  const totalPayable = activeSuppliers.reduce(
    (sum, s) => sum + Math.max(0, s.balanceDue),
    0,
  );

  const visible = suppliers.filter((s) => {
    if (!showArchived && s.isArchived) return false;
    if (showArchived && !s.isArchived) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.phone && s.phone.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {isMy ? "ပစ္စည်းသွင်းသူများ" : "Suppliers"}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {isMy
              ? "ပစ္စည်းအဝယ်စာရင်း၊ ပေးချေပြီးငွေနှင့် ပေးရန်ကျန်ငွေများ စီမံပါ"
              : "Track supplier purchase totals, payments, and remaining payable balances"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="px-4 py-2.5 text-xs font-semibold bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl shadow-lg shadow-rose-950/50 inline-flex items-center gap-1.5 self-start sm:self-auto transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>{isMy ? "ပစ္စည်းသွင်းသူ အသစ်" : "New Supplier"}</span>
        </button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#282F47] text-rose-400 hidden sm:block">
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-400">
              {isMy ? "အသုံးပြုနေသော ပေးသွင်းသူ" : "Active Suppliers"}
            </p>
            <p className="text-xl font-bold text-white mt-0.5">
              {activeSuppliers.length}
            </p>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 hidden sm:block">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-400">
              {isMy ? "ပေးရန်ကျန်ငွေ စုစုပေါင်း" : "Total Payable Due"}
            </p>
            <p className="font-mono text-lg sm:text-xl font-bold text-amber-300 mt-0.5 truncate">
              {formatMMK(totalPayable)}
            </p>
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up delay-150">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isMy
                ? "အမည် သို့မဟုတ် ဖုန်းနံပါတ် ရှာပါ..."
                : "Search supplier name or phone..."
            }
            className="w-full pl-9 pr-3 py-2 bg-[#171B2B] border border-[#2C334D] rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className={`self-start sm:self-auto px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
            showArchived
              ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
              : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
          }`}
        >
          {showArchived
            ? isMy
              ? "ပိတ်သိမ်းထားသည်များ ပြနေသည်"
              : "Showing Archived"
            : isMy
              ? "ပိတ်သိမ်းထားသည်များ ကြည့်ရန်"
              : "Show Archived"}
        </button>
      </div>

      {/* Supplier Cards */}
      <div className="space-y-3 animate-fade-up delay-225">
        {visible.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
            <p className="text-sm text-slate-400">
              {isMy ? "ပစ္စည်းသွင်းသူစာရင်း မတွေ့ပါ။" : "No suppliers found."}
            </p>
          </div>
        ) : (
          visible.map((s) => (
            <div
              key={s.id}
              className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/50 rounded-3xl p-4 sm:p-5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={`/suppliers/${s.id}`}
                    className="font-bold text-base text-white hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
                  >
                    <span>{s.name}</span>
                    <ArrowUpRight className="w-4 h-4 text-rose-400 shrink-0" />
                  </Link>
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                      s.balanceDue > 0
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        : s.balanceDue < 0
                          ? "bg-sky-500/15 text-sky-300 border-sky-500/40"
                          : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    }`}
                  >
                    {s.balanceDue > 0
                      ? `${isMy ? "ပေးရန်ကျန်" : "Due"}: ${formatMMK(s.balanceDue)}`
                      : s.balanceDue < 0
                        ? `${isMy ? "ကြိုပေးငွေ" : "Advance"}: ${formatMMK(Math.abs(s.balanceDue))}`
                        : isMy
                          ? "ရှင်းပြီး"
                          : "Settled"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                  {s.phone && (
                    <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                      <Phone className="w-3 h-3 text-rose-400" />
                      {s.phone}
                    </span>
                  )}
                  <span>
                    {isMy ? "အဝယ်စုစုပေါင်း" : "Purchases"}:{" "}
                    <strong className="font-mono text-slate-200">
                      {formatMMK(s.totalPurchased)}
                    </strong>
                  </span>
                  <span>
                    {isMy ? "ပေးချေပြီး" : "Paid"}:{" "}
                    <strong className="font-mono text-emerald-300">
                      {formatMMK(s.totalPaid)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto shrink-0">
                {!s.isArchived && (
                  <button
                    type="button"
                    onClick={() => setPayTarget(s)}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
                  >
                    {isMy ? "ငွေပေးချေမည်" : "Record Payment"}
                  </button>
                )}

                <Link
                  href={`/suppliers/${s.id}`}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
                >
                  {isMy ? "စာရင်းချုပ်" : "Ledger"}
                </Link>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await toggleArchiveSupplierAction(s.id);
                      if (res?.error) toast.error(res.error);
                      else
                        toast.success(
                          isMy
                            ? s.isArchived
                              ? "ပြန်လည်ဖွင့်လှစ်ပြီးပါပြီ"
                              : "ပိတ်သိမ်းပြီးပါပြီ"
                            : s.isArchived
                              ? "Supplier restored"
                              : "Supplier archived",
                        );
                    })
                  }
                  className="p-2 rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-300 hover:text-amber-300 border border-[#2C334D] transition-colors"
                  title={
                    s.isArchived
                      ? isMy
                        ? "ပြန်ဖွင့်မည်"
                        : "Restore"
                      : isMy
                        ? "ပိတ်သိမ်းမည်"
                        : "Archive"
                  }
                >
                  {s.isArchived ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Extracted Drawers */}
      <AddSupplierDrawer open={addOpen} onClose={() => setAddOpen(false)} />

      <SupplierPaymentDrawer
        target={payTarget}
        todayISO={todayISO}
        onClose={() => setPayTarget(null)}
      />
    </div>
  );
}