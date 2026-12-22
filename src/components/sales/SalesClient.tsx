"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import PaginationBar from "@/components/shared/PaginationBar";
import ViewModeToggle, {
  usePersistedViewMode,
} from "@/components/shared/ViewModeToggle";
import ReceiptVoucherModal, {
  type ShopReceiptInfo,
} from "@/components/sales/ReceiptVoucherModal";
import SalesReturnModal from "@/components/sales/SalesReturnModal";
import VoidSaleDrawer from "@/components/sales/VoidSaleDrawer";
import SalesListView from "./SalesListView";
import VoidedSalesListView from "./VoidedSalesListView";
import NewSaleDrawer from "./NewSaleDrawer";
import type {
  CustomerOption,
  SaleOrderRow,
  SellableProduct,
  VoidedSaleOrderRow,
} from "./types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { formatMMK } from "@/lib/constants";
import {
  Plus,
  TrendingUp,
  Search,
  Wallet,
  CheckCircle2,
  Ban,
} from "lucide-react";

export type { SaleOrderRow, SellableProduct, VoidedSaleOrderRow } from "./types";

function getYangonDateISO(isoString: string): string {
  const dt = new Date(new Date(isoString).getTime() + 6.5 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

export default function SalesClient({
  orders,
  voidedOrders = [],
  products,
  customers = [],
  shopInfo,
  todayISO,
}: {
  orders: SaleOrderRow[];
  voidedOrders?: VoidedSaleOrderRow[];
  products: SellableProduct[];
  customers?: CustomerOption[];
  shopInfo?: ShopReceiptInfo;
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [viewMode, setViewMode] = usePersistedViewMode(
    "ledger_view_sales",
    "table",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<"ALL" | "TODAY" | "MONTH">(
    "MONTH",
  );
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PAID" | "PARTIAL" | "UNPAID" | "VOIDED"
  >("ALL");

  // Modals & Drawers
  const [posOpen, setPosOpen] = useState(false);
  const [voucherOrder, setVoucherOrder] = useState<SaleOrderRow | null>(null);
  const [returnOrder, setReturnOrder] = useState<SaleOrderRow | null>(null);
  const [voidTarget, setVoidTarget] = useState<SaleOrderRow | null>(null);

  const currentMonth = todayISO.slice(0, 7);

  const dateAndSearchOrders = orders.filter((o) => {
    if (dateFilter === "TODAY" && o.orderDate !== todayISO) return false;
    if (dateFilter === "MONTH" && !o.orderDate.startsWith(currentMonth))
      return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchCustomer = o.customerName.toLowerCase().includes(q);
      const matchVoucher = o.id.slice(-6).toLowerCase().includes(q);
      const matchItem = o.items.some((it) =>
        it.productName.toLowerCase().includes(q),
      );
      return matchCustomer || matchVoucher || matchItem;
    }
    return true;
  });

  const dateAndSearchVoided = voidedOrders.filter((o) => {
    const voidedDateISO = getYangonDateISO(o.deletedAt);
    if (
      dateFilter === "TODAY" &&
      o.orderDate !== todayISO &&
      voidedDateISO !== todayISO
    ) {
      return false;
    }
    if (
      dateFilter === "MONTH" &&
      !o.orderDate.startsWith(currentMonth) &&
      !voidedDateISO.startsWith(currentMonth)
    ) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchCustomer = o.customerName.toLowerCase().includes(q);
      const matchVoucher = o.id.slice(-6).toLowerCase().includes(q);
      const matchReason = (o.voidReason ?? "").toLowerCase().includes(q);
      const matchItem = o.items.some((it) =>
        it.productName.toLowerCase().includes(q),
      );
      return matchCustomer || matchVoucher || matchReason || matchItem;
    }
    return true;
  });

  // Active-only KPI totals (never mix voided orders into revenue/profit)
  const periodTotalSales = dateAndSearchOrders.reduce(
    (s, o) => s + o.totalAmount,
    0,
  );
  const periodPaid = dateAndSearchOrders.reduce((s, o) => s + o.paidAmount, 0);
  const periodUnpaid = dateAndSearchOrders.reduce(
    (s, o) => s + Math.max(0, o.totalAmount - o.paidAmount),
    0,
  );
  const periodProfit = dateAndSearchOrders.reduce((s, o) => s + o.profit, 0);

  const isVoidedTab = statusFilter === "VOIDED";
  const filteredOrders = isVoidedTab
    ? []
    : dateAndSearchOrders.filter((o) => {
        if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
        return true;
      });

  const activeTotalItems = isVoidedTab
    ? dateAndSearchVoided.length
    : filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(activeTotalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = filteredOrders.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const paginatedVoided = dateAndSearchVoided.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {isMy ? "အရောင်းနှင့် အမြတ်စာရင်း" : "Sales & Profit Ledger"}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {isMy
              ? "လက်ငင်းရငွေ၊ အကြွေးကျန်ငွေ၊ ပစ္စည်းပြန်သွင်းမှု၊ ပယ်ဖျက်မှတ်တမ်းနှင့် ဘောင်ချာများ စီမံပါ"
              : "Track collected cash, unpaid credit dues, returns, voided logs, and vouchers"}
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setPosOpen(true)}
          className="rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 shadow-lg shadow-rose-950/50 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          {isMy ? "အရောင်းအသစ် ထည့်မည်" : "New Sale"}
        </Button>
      </div>

      {/* 4-Card Period Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-75">
        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "စုစုပေါင်း အရောင်း" : "Total Sales"}
            </p>
            <p className="font-mono text-base sm:text-xl font-bold text-white mt-1">
              {formatMMK(periodTotalSales)}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[#171B2B] border-emerald-500/35 rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isMy ? "ငွေရရှိပြီး" : "Paid (Collected)"}</span>
            </div>
            <p className="font-mono text-base sm:text-xl font-bold text-emerald-300 mt-1">
              {formatMMK(periodPaid)}
            </p>
          </CardContent>
        </Card>

        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === "UNPAID" ? "ALL" : "UNPAID");
            setPage(1);
          }}
          className={`text-left bg-[#171B2B] border rounded-2xl transition-all ${
            statusFilter === "UNPAID"
              ? "border-amber-400 bg-[#1E2336]"
              : periodUnpaid > 0
                ? "border-amber-500/45 hover:bg-[#1C2134]"
                : "border-[#2C334D]"
          }`}
        >
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-amber-300">
              <Wallet className="w-3.5 h-3.5" />
              <span>{isMy ? "အကြွေးကျန်ငွေ" : "Unpaid (Credit Due)"}</span>
            </div>
            <p className="font-mono text-base sm:text-xl font-bold text-amber-300 mt-1">
              {formatMMK(periodUnpaid)}
            </p>
          </div>
        </button>

        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-300">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isMy ? "အကြမ်းဖျင်း အမြတ်" : "Gross Profit"}</span>
            </div>
            <p
              className={`font-mono text-base sm:text-xl font-bold mt-1 ${
                periodProfit >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {periodProfit > 0 ? "+" : ""}
              {formatMMK(periodProfit)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Date, Search, View Toggle & Status Filters */}
      <div className="space-y-2.5 animate-fade-up delay-150">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl bg-[#111420] border border-[#262C42] self-start shrink-0">
            {(
              [
                { id: "TODAY", label: isMy ? "ယနေ့" : "Today" },
                { id: "MONTH", label: isMy ? "ယခုလ" : "This Month" },
                { id: "ALL", label: isMy ? "မှတ်တမ်းအားလုံး" : "All Records" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setDateFilter(t.id);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  dateFilter === t.id
                    ? "bg-[#1D2338] text-white border border-[#343E60]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto lg:min-w-80 lg:max-w-md justify-end">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  isMy
                    ? "ပစ္စည်း၊ ဝယ်သူ၊ #ဘောင်ချာ၊ အကြောင်းအရင်း ရှာပါ..."
                    : "Search item, buyer, #voucher, or reason..."
                }
                className="pl-9 h-9 rounded-xl bg-[#171B2B] border-[#2C334D] text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <ViewModeToggle
              mode={viewMode}
              onChange={setViewMode}
              isMy={isMy}
            />
          </div>
        </div>

        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: "ALL",
                label: `${isMy ? "အားလုံး" : "All"} (${dateAndSearchOrders.length})`,
              },
              {
                id: "PAID",
                label: `${isMy ? "ငွေချေပြီး" : "Paid"} (${
                  dateAndSearchOrders.filter((o) => o.status === "PAID").length
                })`,
              },
              {
                id: "PARTIAL",
                label: `${isMy ? "တစ်ဝက်ပေး" : "Partial"} (${
                  dateAndSearchOrders.filter((o) => o.status === "PARTIAL")
                    .length
                })`,
              },
              {
                id: "UNPAID",
                label: `${isMy ? "အကြွေး" : "Unpaid"} (${
                  dateAndSearchOrders.filter((o) => o.status === "UNPAID")
                    .length
                })`,
              },
              {
                id: "VOIDED",
                label: `${isMy ? "ပယ်ဖျက်ပြီး" : "Voided"} (${dateAndSearchVoided.length})`,
              },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setStatusFilter(st.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-1 ${
                statusFilter === st.id
                  ? st.id === "UNPAID"
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/45"
                    : st.id === "PAID"
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/45"
                      : "bg-rose-500/20 text-rose-300 border-rose-500/45"
                  : st.id === "VOIDED"
                    ? "bg-[#171B2B] text-rose-300/80 border-rose-500/30 hover:text-rose-200 hover:border-rose-500/50"
                    : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
              }`}
            >
              {st.id === "VOIDED" && <Ban className="w-3 h-3" />}
              <span>{st.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Orders List (Active or Voided Audit View) + Pagination */}
      <div className="space-y-3 animate-fade-up delay-225">
        {isVoidedTab ? (
          <VoidedSalesListView orders={paginatedVoided} viewMode={viewMode} />
        ) : (
          <SalesListView
            orders={paginatedOrders}
            viewMode={viewMode}
            onReturn={setReturnOrder}
            onVoucher={setVoucherOrder}
            onVoid={setVoidTarget}
          />
        )}

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={activeTotalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isMy={isMy}
        />
      </div>

      {/* Modular Drawers & Modals */}
      <NewSaleDrawer
        open={posOpen}
        onClose={() => setPosOpen(false)}
        products={products}
        customers={customers}
        todayISO={todayISO}
      />

      <VoidSaleDrawer order={voidTarget} onClose={() => setVoidTarget(null)} />

      <SalesReturnModal
        order={returnOrder}
        todayISO={todayISO}
        onClose={() => setReturnOrder(null)}
      />

      <ReceiptVoucherModal
        order={voucherOrder}
        shopInfo={
          shopInfo ?? {
            shopName: "Shop Voucher",
            shopPhone: null,
            shopAddress: null,
            receiptFooter: null,
          }
        }
        onClose={() => setVoucherOrder(null)}
      />
    </div>
  );
}