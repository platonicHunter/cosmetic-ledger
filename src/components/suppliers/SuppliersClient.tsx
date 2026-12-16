"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { toggleArchiveSupplierAction } from "@/actions/supplier.actions";
import { useLanguage } from "@/lib/i18n";
import PaginationBar from "@/components/shared/PaginationBar";
import ViewModeToggle, {
  usePersistedViewMode,
} from "@/components/shared/ViewModeToggle";
import { formatMMK } from "@/lib/constants";
import AddSupplierDrawer from "./AddSupplierDrawer";
import SupplierPaymentDrawer from "./SupplierPaymentDrawer";
import SuppliersListView from "./SuppliersListView";
import type { SupplierSummary } from "./types";
import { Truck, Plus, Search, Wallet } from "lucide-react";

export type { SupplierSummary } from "./types";

export default function SuppliersClient({
  suppliers,
  todayISO,
}: {
  suppliers: SupplierSummary[];
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [viewMode, setViewMode] = usePersistedViewMode(
    "ledger_view_suppliers",
    "table",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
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

  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = visible.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  function handleArchiveToggle(s: SupplierSummary) {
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
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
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

      {/* Search, Archive Filter & View Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 animate-fade-up delay-150">
        <button
          type="button"
          onClick={() => {
            setShowArchived((v) => !v);
            setPage(1);
          }}
          className={`self-start px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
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

        <div className="flex items-center gap-2 w-full lg:w-auto lg:min-w-80 lg:max-w-md justify-end">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={
                isMy
                  ? "အမည် သို့မဟုတ် ဖုန်းနံပါတ် ရှာပါ..."
                  : "Search supplier name or phone..."
              }
              className="w-full h-9 pl-9 pr-3 bg-[#171B2B] border border-[#2C334D] rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
            />
          </div>

          <ViewModeToggle mode={viewMode} onChange={setViewMode} isMy={isMy} />
        </div>
      </div>

      {/* Supplier List + Pagination */}
      <div className="space-y-3 animate-fade-up delay-225">
        <SuppliersListView
          suppliers={paginated}
          viewMode={viewMode}
          isPending={isPending}
          onPay={setPayTarget}
          onArchiveToggle={handleArchiveToggle}
        />

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={visible.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isMy={isMy}
        />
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
