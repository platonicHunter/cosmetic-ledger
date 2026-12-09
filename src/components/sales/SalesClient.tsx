"use client";

import { useState, useTransition } from "react";
import { createSaleAction, deleteSaleAction } from "@/actions/order.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import EntityCombobox from "@/components/shared/EntityCombobox";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import VoucherCard, { type VoucherData } from "@/components/shared/VoucherCard";
import {
  formatMMK,
  getPaymentMethodMeta,
  type PaymentMethodValue,
} from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import {
  ShoppingBag,
  Plus,
  Trash2,
  TrendingUp,
  ReceiptText,
  Search,
  Calendar,
  Loader2,
  X,
} from "lucide-react";

export type SellableProduct = {
  id: string;
  name: string;
  defaultCostPrice: number;
  defaultSellPrice: number;
  currentStock: number;
};

export type SaleOrderRow = {
  id: string;
  orderDate: string;
  customerName: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  totalCost: number;
  profit: number;
  paymentMethod: string | null;
  note: string | null;
  items: {
    id: string;
    productId: string;
    productName: string;
    quantity: number;
    unitCost: number;
    unitPrice: number;
    total: number;
  }[];
};

type CartLine = {
  key: string;
  productId: string;
  quantity: string;
  unitPrice: string;
};

export default function SalesClient({
  orders,
  products,
  todayISO,
}: {
  orders: SaleOrderRow[];
  products: SellableProduct[];
  todayISO: string;
}) {
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<"ALL" | "TODAY" | "MONTH">("MONTH");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // New Sale POS Drawer
  const [posOpen, setPosOpen] = useState(false);
  const [orderDate, setOrderDate] = useState(todayISO);
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodValue>("CASH");
  const [discount, setDiscount] = useState("0");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<CartLine[]>([]);

  // Voucher Modal
  const [selectedVoucher, setSelectedVoucher] = useState<VoucherData | null>(null);

  const currentMonth = todayISO.slice(0, 7);

  const filteredOrders = orders.filter((o) => {
    if (dateFilter === "TODAY" && o.orderDate !== todayISO) return false;
    if (dateFilter === "MONTH" && !o.orderDate.startsWith(currentMonth))
      return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchCustomer = o.customerName.toLowerCase().includes(q);
      const matchItem = o.items.some((it) =>
        it.productName.toLowerCase().includes(q)
      );
      return matchCustomer || matchItem;
    }
    return true;
  });

  const periodRevenue = filteredOrders.reduce((s, o) => s + o.totalAmount, 0);
  const periodCost = filteredOrders.reduce((s, o) => s + o.totalCost, 0);
  const periodProfit = filteredOrders.reduce((s, o) => s + o.profit, 0);

  const productOptions = products.map((p) => ({
    id: p.id,
    label: p.name,
    sublabel: `Sell: ${formatMMK(p.defaultSellPrice)}`,
    badge: `Stock: ${p.currentStock}`,
  }));

  function openNewSale() {
    const first = products[0];
    setOrderDate(todayISO);
    setCustomerName("");
    setPaymentMethod("CASH");
    setDiscount("0");
    setNote("");
    setLines(
      first
        ? [
            {
              key: crypto.randomUUID(),
              productId: first.id,
              quantity: "1",
              unitPrice: String(first.defaultSellPrice),
            },
          ]
        : []
    );
    setPosOpen(true);
  }

  function addLine() {
    const first = products[0];
    if (!first) return;
    setLines((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        productId: first.id,
        quantity: "1",
        unitPrice: String(first.defaultSellPrice),
      },
    ]);
  }

  function updateLine(key: string, patch: Partial<CartLine>) {
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, ...patch } : line))
    );
  }

  function removeLine(key: string) {
    setLines((prev) => prev.filter((line) => line.key !== key));
  }

  // Live Cart Calculations
  const productMap = new Map(products.map((p) => [p.id, p]));
  const cartSubtotal = lines.reduce((sum, line) => {
    const qty = Math.max(0, Number(line.quantity) || 0);
    const price = Math.max(0, Number(line.unitPrice) || 0);
    return sum + qty * price;
  }, 0);

  const cartCost = lines.reduce((sum, line) => {
    const prod = productMap.get(line.productId);
    const qty = Math.max(0, Number(line.quantity) || 0);
    return sum + qty * (prod?.defaultCostPrice ?? 0);
  }, 0);

  const cartDiscount = Math.min(cartSubtotal, Math.max(0, Number(discount) || 0));
  const cartGrandTotal = Math.max(0, cartSubtotal - cartDiscount);
  const cartEstimatedProfit = cartGrandTotal - cartCost;

  function handleSaveSale(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await createSaleAction({
        orderDate,
        customerName,
        paymentMethod,
        discount: Number(discount || 0),
        note,
        items: lines.map((l) => ({
          productId: l.productId,
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
        })),
      });

      if (res?.error) {
        setMsg({ type: "err", text: res.error });
      } else {
        setPosOpen(false);
        setMsg({ type: "ok", text: "Sale recorded and profit updated" });
      }
    });
  }

  function openVoucher(order: SaleOrderRow) {
    setSelectedVoucher({
      id: order.id,
      date: order.orderDate,
      customerName: order.customerName,
      paymentMethod: order.paymentMethod || "CASH",
      totalAmount: order.totalAmount,
      paidAmount: order.totalAmount,
      discount: order.discount,
      note: order.note,
      items: order.items.map((it) => ({
        id: it.id,
        productName: it.productName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        subtotal: it.total,
      })),
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Sales &amp; Profit Ledger
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Record sales orders and track realized profit per item and voucher
          </p>
        </div>

        <button
          type="button"
          onClick={openNewSale}
          className="px-4 py-2.5 text-xs font-semibold bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl shadow-lg shadow-rose-950/50 inline-flex items-center gap-1.5 self-start sm:self-auto transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Sale</span>
        </button>
      </div>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-3 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Sales Revenue</p>
          <p className="font-mono text-base sm:text-xl font-bold text-white mt-1">
            {formatMMK(periodRevenue)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Product Cost</p>
          <p className="font-mono text-base sm:text-xl font-bold text-slate-300 mt-1">
            {formatMMK(periodCost)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-emerald-500/45 rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs text-emerald-300">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Gross Profit</span>
          </div>
          <p
            className={`font-mono text-base sm:text-xl font-bold mt-1 ${
              periodProfit >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {periodProfit >= 0 ? "+" : ""}
            {formatMMK(periodProfit)}
          </p>
        </div>
      </div>

      {msg && (
        <div
          className={`text-sm font-medium px-4 py-3 rounded-2xl animate-fade-in ${
            msg.type === "ok"
              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
              : "bg-rose-500/15 text-rose-300 border border-rose-500/40 animate-shake"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up delay-150">
        <div className="inline-flex p-1 rounded-2xl bg-[#111420] border border-[#262C42] self-start">
          {(
            [
              { id: "TODAY", label: "Today" },
              { id: "MONTH", label: "This Month" },
              { id: "ALL", label: "All Records" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDateFilter(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                dateFilter === t.id
                  ? "bg-[#1D2338] text-white border border-[#343E60]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item or buyer..."
            className="w-full pl-9 pr-3 py-2 bg-[#171B2B] border border-[#2C334D] rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-3 animate-fade-up delay-225">
        {filteredOrders.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center space-y-2">
            <ShoppingBag className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-400">
              No sales records found for this period.
            </p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const payMeta = getPaymentMethodMeta(order.paymentMethod);
            return (
              <div
                key={order.id}
                className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/50 rounded-3xl p-4 sm:p-5 transition-all space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-400">
                      #{order.id.slice(-6).toUpperCase()}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      {formatDateShort(order.orderDate)}
                    </span>
                    {order.customerName !== "Walk-in Customer" && (
                      <span className="text-xs font-semibold text-slate-200 bg-[#0F121D] border border-[#282F47] px-2.5 py-0.5 rounded-full">
                        {order.customerName}
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${payMeta.badgeClass}`}
                    >
                      {payMeta.shortLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 self-end sm:self-auto">
                    <div className="text-right">
                      <p className="font-mono font-bold text-base text-white">
                        {formatMMK(order.totalAmount)}
                      </p>
                      <p
                        className={`font-mono text-xs font-semibold ${
                          order.profit >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {order.profit >= 0 ? "+" : ""}
                        {formatMMK(order.profit)} profit
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openVoucher(order)}
                      className="p-2 rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-300 border border-[#2C334D] transition-colors"
                      title="View Receipt"
                    >
                      <ReceiptText className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (!confirm("Void this sale and restore product stock?"))
                          return;
                        startTransition(async () => {
                          const res = await deleteSaleAction(order.id);
                          if (res?.error) setMsg({ type: "err", text: res.error });
                        });
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 border border-transparent hover:border-rose-500/35 transition-colors"
                      title="Delete Sale"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Line Items Summary */}
                <div className="pt-2.5 border-t border-[#252B42] space-y-1.5">
                  {order.items.map((it) => {
                    const lineProfit = (it.unitPrice - it.unitCost) * it.quantity;
                    return (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-200 truncate">
                          {it.productName}{" "}
                          <span className="font-mono text-slate-400">
                            ×{it.quantity}
                          </span>
                        </span>
                        <div className="flex items-center gap-3 shrink-0 font-mono">
                          <span className="text-slate-400">
                            {formatMMK(it.total)}
                          </span>
                          <span
                            className={
                              lineProfit >= 0
                                ? "text-emerald-400"
                                : "text-rose-400"
                            }
                          >
                            ({lineProfit >= 0 ? "+" : ""}
                            {formatMMK(lineProfit)})
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Sale POS Drawer */}
      <BottomDrawer
        open={posOpen}
        onClose={() => setPosOpen(false)}
        title="Record New Sale"
        subtitle="Select sold items — stock deducts and profit calculates automatically"
      >
        {products.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            Please add at least one product in the Products page before recording
            a sale.
          </p>
        ) : (
          <form onSubmit={handleSaveSale} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Sale Date
                </label>
                <input
                  type="date"
                  required
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Buyer Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Walk-in Customer"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            {/* Cart Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Sold Products
                </label>
                <button
                  type="button"
                  onClick={addLine}
                  className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Item</span>
                </button>
              </div>

              {lines.map((line) => {
                const prod = productMap.get(line.productId);
                const qty = Math.max(0, Number(line.quantity) || 0);
                const price = Math.max(0, Number(line.unitPrice) || 0);
                const lineProfit = prod
                  ? (price - prod.defaultCostPrice) * qty
                  : 0;

                return (
                  <div
                    key={line.key}
                    className="p-3 rounded-2xl bg-[#0E111B] border border-[#282F47] space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <EntityCombobox
                          options={productOptions}
                          value={line.productId}
                          onChange={(id) => {
                            const selected = productMap.get(id);
                            updateLine(line.key, {
                              productId: id,
                              unitPrice: selected
                                ? String(selected.defaultSellPrice)
                                : line.unitPrice,
                            });
                          }}
                          placeholder="Choose product..."
                        />
                      </div>

                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-400"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <span className="block text-[11px] text-slate-400 mb-1">
                          Quantity
                        </span>
                        <input
                          type="number"
                          required
                          min={1}
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(line.key, { quantity: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#171B2B] border border-[#2B324B] rounded-xl font-mono text-sm text-slate-100"
                        />
                      </div>

                      <div>
                        <span className="block text-[11px] text-slate-400 mb-1">
                          Unit Sell Price (MMK)
                        </span>
                        <input
                          type="number"
                          required
                          min={0}
                          value={line.unitPrice}
                          onChange={(e) =>
                            updateLine(line.key, { unitPrice: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#171B2B] border border-[#2B324B] rounded-xl font-mono text-sm text-slate-100"
                        />
                      </div>
                    </div>

                    {prod && (
                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#1D2234]">
                        <span className="text-slate-400">
                          Unit Cost:{" "}
                          <span className="font-mono text-slate-300">
                            {formatMMK(prod.defaultCostPrice)}
                          </span>
                        </span>
                        <span
                          className={`font-mono font-semibold ${
                            lineProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          Item Profit: {lineProfit >= 0 ? "+" : ""}
                          {formatMMK(lineProfit)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Discount & Payment Method */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Discount (MMK)
                </label>
                <input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Optional remark"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Received Via
              </label>
              <PaymentMethodPicker
                value={paymentMethod}
                onChange={setPaymentMethod}
              />
            </div>

            {/* Live Profit Summary Box */}
            <div className="rounded-2xl bg-[#0E111B] border border-[#2B324B] p-4 space-y-2 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Total Selling Amount</span>
                <span className="font-mono font-bold text-sm text-white">
                  {formatMMK(cartGrandTotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Total Product Cost</span>
                <span className="font-mono text-slate-300">
                  -{formatMMK(cartCost)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#252B42] font-bold text-sm">
                <span className="text-emerald-300">Net Profit Earned</span>
                <span
                  className={`font-mono ${
                    cartEstimatedProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {cartEstimatedProfit >= 0 ? "+" : ""}
                  {formatMMK(cartEstimatedProfit)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending || lines.length === 0}
              className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white font-semibold rounded-2xl transition-all"
            >
              {isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : (
                "Complete Sale"
              )}
            </button>
          </form>
        )}
      </BottomDrawer>

      {/* Receipt / Voucher Viewer */}
      <VoucherCard
        voucher={selectedVoucher}
        onClose={() => setSelectedVoucher(null)}
      />
    </div>
  );
}