"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createSaleAction, deleteSaleAction } from "@/actions/order.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import EntityCombobox from "@/components/shared/EntityCombobox";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import ReceiptVoucherModal, {
  type ShopReceiptInfo,
} from "@/components/sales/ReceiptVoucherModal";
import SalesReturnModal from "@/components/sales/SalesReturnModal";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
  Search,
  Calendar,
  X,
  AlertCircle,
  Wallet,
  CheckCircle2,
  Receipt,
  Truck,
  RotateCcw,
} from "lucide-react";

export type SellableProduct = {
  id: string;
  name: string;
  unit?: string;
  defaultCostPrice: number;
  defaultSellPrice: number;
  currentStock: number;
};

export type SaleOrderRow = {
  id: string;
  orderDate: string;
  customerId: string;
  customerName: string;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
  totalCost: number;
  profit: number;
  paymentMethod: string | null;
  note: string | null;
  items: {
    id: string;
    productId: string;
    productName: string;
    unit?: string;
    quantity: number;
    returnedQty?: number;
    unitCost: number;
    unitPrice: number;
    total: number;
  }[];
};

type CustomerOption = {
  id: string;
  name: string;
  phone: string | null;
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
  customers = [],
  shopInfo,
  todayISO,
}: {
  orders: SaleOrderRow[];
  products: SellableProduct[];
  customers?: CustomerOption[];
  shopInfo?: ShopReceiptInfo;
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<"ALL" | "TODAY" | "MONTH">(
    "MONTH",
  );
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PAID" | "PARTIAL" | "UNPAID"
  >("ALL");
  const [isPending, startTransition] = useTransition();

  // Receipt Voucher Modal & Sales Return Modal
  const [voucherOrder, setVoucherOrder] = useState<SaleOrderRow | null>(null);
  const [returnOrder, setReturnOrder] = useState<SaleOrderRow | null>(null);

  // New Sale Drawer
  const [posOpen, setPosOpen] = useState(false);
  const [orderDate, setOrderDate] = useState(todayISO);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodValue>("CASH");
  const [paidMode, setPaidMode] = useState<"FULL" | "PARTIAL" | "UNPAID">(
    "FULL",
  );
  const [partialPaidInput, setPartialPaidInput] = useState("");
  const [discount, setDiscount] = useState("0");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<CartLine[]>([]);

  const currentMonth = todayISO.slice(0, 7);

  const dateAndSearchOrders = orders.filter((o) => {
    if (dateFilter === "TODAY" && o.orderDate !== todayISO) return false;
    if (dateFilter === "MONTH" && !o.orderDate.startsWith(currentMonth))
      return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchCustomer = o.customerName.toLowerCase().includes(q);
      const matchItem = o.items.some((it) =>
        it.productName.toLowerCase().includes(q),
      );
      return matchCustomer || matchItem;
    }
    return true;
  });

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

  const filteredOrders = dateAndSearchOrders.filter((o) => {
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
    return true;
  });

  const productOptions = products.map((p) => ({
    id: p.id,
    label: p.name,
    sublabel: isMy
      ? `ရောင်းဈေး: ${formatMMK(p.defaultSellPrice)}`
      : `Sell: ${formatMMK(p.defaultSellPrice)}`,
    badge:
      p.currentStock <= 0
        ? isMy
          ? `ကုန်ပြီ (0 ${p.unit || "pcs"})`
          : `Out of stock (0 ${p.unit || "pcs"})`
        : isMy
          ? `လက်ကျန်: ${p.currentStock} ${p.unit || "pcs"}`
          : `Stock: ${p.currentStock} ${p.unit || "pcs"}`,
  }));

  const customerOptions = customers.map((c) => ({
    id: c.id,
    label: c.name,
    sublabel: c.phone || undefined,
  }));

  function getStatusLabel(status: string) {
    if (status === "PAID") return isMy ? "ငွေချေပြီး" : "PAID";
    if (status === "PARTIAL") return isMy ? "တစ်ဝက်ပေး" : "PARTIAL";
    return isMy ? "အကြွေး" : "UNPAID";
  }

  function openNewSale() {
    const firstAvailable =
      products.find((p) => p.currentStock > 0) ?? products[0];
    setOrderDate(todayISO);
    setSelectedCustomerId("");
    setNewCustomerName("");
    setPaymentMethod("CASH");
    setPaidMode("FULL");
    setPartialPaidInput("");
    setDiscount("0");
    setDeliveryFee("0");
    setNote("");
    setLines(
      firstAvailable
        ? [
            {
              key: crypto.randomUUID(),
              productId: firstAvailable.id,
              quantity: "1",
              unitPrice: String(firstAvailable.defaultSellPrice),
            },
          ]
        : [],
    );
    setPosOpen(true);
  }

  function addLine() {
    const firstAvailable =
      products.find((p) => p.currentStock > 0) ?? products[0];
    if (!firstAvailable) return;
    setLines((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        productId: firstAvailable.id,
        quantity: "1",
        unitPrice: String(firstAvailable.defaultSellPrice),
      },
    ]);
  }

  function updateLine(key: string, patch: Partial<CartLine>) {
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  }

  function removeLine(key: string) {
    setLines((prev) => prev.filter((line) => line.key !== key));
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  const requestedByProduct = new Map<string, number>();

  for (const line of lines) {
    const qty = Math.max(0, Number(line.quantity) || 0);
    requestedByProduct.set(
      line.productId,
      (requestedByProduct.get(line.productId) ?? 0) + qty,
    );
  }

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

  const cartDiscount = Math.min(
    cartSubtotal,
    Math.max(0, Number(discount) || 0),
  );
  const cartDeliveryFee = Math.max(0, Number(deliveryFee) || 0);
  const cartGrandTotal = Math.max(
    0,
    cartSubtotal - cartDiscount + cartDeliveryFee,
  );
  const cartEstimatedProfit =
    Math.max(0, cartSubtotal - cartDiscount) - cartCost;

  const computedPaidNow =
    paidMode === "FULL"
      ? cartGrandTotal
      : paidMode === "UNPAID"
        ? 0
        : Math.min(cartGrandTotal, Math.max(0, Number(partialPaidInput) || 0));
  const computedDue = Math.max(0, cartGrandTotal - computedPaidNow);

  function handleSaveSale(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;

    for (const [pid, reqQty] of requestedByProduct.entries()) {
      const prod = productMap.get(pid);
      if (!prod) continue;
      const unitLabel = prod.unit || "pcs";
      if (prod.currentStock <= 0) {
        toast.error(
          isMy
            ? `"${prod.name}" တွင် လက်ကျန် Stock မရှိတော့ပါ (0 ${unitLabel})`
            : `"${prod.name}" is out of stock (0 ${unitLabel})`,
        );
        return;
      }
      if (reqQty > prod.currentStock) {
        toast.error(
          isMy
            ? `"${prod.name}" လက်ကျန်မလုံလောက်ပါ (လက်ကျန် ${prod.currentStock} ${unitLabel} သာရှိသည်)`
            : `Insufficient stock for "${prod.name}" (only ${prod.currentStock} ${unitLabel} available)`,
        );
        return;
      }
    }

    if (computedDue > 0 && !selectedCustomerId && !newCustomerName.trim()) {
      toast.error(
        isMy
          ? "အကြွေး/တစ်ဝက်ပေး ဘောင်ချာအတွက် ဝယ်သူအမည် ရွေးချယ်ပါ"
          : "Please select or enter a customer name for unpaid/partial sales",
      );
      return;
    }

    startTransition(async () => {
      const res = await createSaleAction({
        orderDate,
        customerId: selectedCustomerId || undefined,
        customerName: selectedCustomerId
          ? undefined
          : newCustomerName.trim() || "Walk-in Customer",
        paidAmount: computedPaidNow,
        paymentMethod: computedPaidNow > 0 ? paymentMethod : undefined,
        discount: Number(discount || 0),
        deliveryFee: Number(deliveryFee || 0),
        note,
        items: lines.map((l) => ({
          productId: l.productId,
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
        })),
      });

      if (res?.error) {
        toast.error(res.error);
      } else {
        setPosOpen(false);
        toast.success(
          computedDue > 0
            ? isMy
              ? `အရောင်းမှတ်တမ်း သိမ်းပြီးပါပြီ • အကြွေးကျန်: ${formatMMK(computedDue)}`
              : `Sale saved • Balance due: ${formatMMK(computedDue)}`
            : isMy
              ? "အရောင်းမှတ်တမ်းနှင့် အမြတ်စာရင်း သိမ်းပြီးပါပြီ"
              : "Sale recorded and profit updated",
        );
      }
    });
  }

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
              ? "လက်ငင်းရငွေ၊ အကြွေးကျန်ငွေ၊ ပစ္စည်းပြန်သွင်းမှုနှင့် ဝယ်သူဘောင်ချာများ စီမံပါ"
              : "Track collected cash, unpaid credit dues, returns, and customer vouchers"}
          </p>
        </div>

        <Button
          type="button"
          onClick={openNewSale}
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
          onClick={() =>
            setStatusFilter(statusFilter === "UNPAID" ? "ALL" : "UNPAID")
          }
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

      {/* Date, Payment Status & Search Filters */}
      <div className="space-y-2.5 animate-fade-up delay-150">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl bg-[#111420] border border-[#262C42] self-start">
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
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isMy
                  ? "ပစ္စည်းအမည် သို့မဟုတ် ဝယ်သူရှာပါ..."
                  : "Search item or buyer..."
              }
              className="pl-9 rounded-xl bg-[#171B2B] border-[#2C334D] text-slate-100 placeholder:text-slate-500"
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
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                statusFilter === st.id
                  ? st.id === "UNPAID"
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/45"
                    : st.id === "PAID"
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/45"
                      : "bg-rose-500/20 text-rose-300 border-rose-500/45"
                  : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-3 animate-fade-up delay-225">
        {filteredOrders.length === 0 ? (
          <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
            <CardContent className="p-8 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="text-sm text-slate-400">
                {isMy
                  ? "ရှာဖွေထားသော စာရင်းနှင့် ကိုက်ညီသည့် အရောင်းမှတ်တမ်း မရှိပါ။"
                  : "No sales records match your current filter."}
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredOrders.map((order) => {
            const payMeta = getPaymentMethodMeta(order.paymentMethod);
            const balanceDue = Math.max(
              0,
              order.totalAmount - order.paidAmount,
            );
            const hasReturnedItems = order.items.some(
              (it) => (it.returnedQty ?? 0) > 0,
            );
            const canReturnMore = order.items.some(
              (it) => it.quantity - (it.returnedQty ?? 0) > 0,
            );

            return (
              <Card
                key={order.id}
                className="bg-[#171B2B] hover:bg-[#1C2134] border-[#2C334D] hover:border-rose-500/50 rounded-3xl transition-all"
              >
                <CardContent className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-400">
                        #{order.id.slice(-6).toUpperCase()}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                        <Calendar className="w-3.5 h-3.5 text-rose-400" />
                        {formatDateShort(order.orderDate)}
                      </span>
                      <Link
                        href={`/customers/${order.customerId}`}
                        className="text-xs font-semibold text-slate-200 hover:text-rose-300 bg-[#0F121D] border border-[#282F47] px-2.5 py-0.5 rounded-full transition-colors"
                      >
                        {order.customerName}
                      </Link>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          order.status === "PAID"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                            : order.status === "PARTIAL"
                              ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/35"
                        }`}
                      >
                        {getStatusLabel(order.status)}
                      </Badge>
                      {order.paymentMethod && (
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${payMeta.badgeClass}`}
                        >
                          {payMeta.shortLabel}
                        </Badge>
                      )}
                      {order.deliveryFee > 0 && (
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-sky-500/15 text-sky-300 border-sky-500/35"
                        >
                          <Truck className="w-3 h-3 mr-1" />
                          {isMy ? "ပို့ခ" : "Deli"}: {formatMMK(order.deliveryFee)}
                        </Badge>
                      )}
                      {hasReturnedItems && (
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-amber-500/15 text-amber-300 border-amber-500/35"
                        >
                          {isMy ? "ပြန်သွင်းရှိ" : "Returned"}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
                      <div className="text-right mr-1">
                        <p className="font-mono font-bold text-base text-white">
                          {formatMMK(order.totalAmount)}
                        </p>
                        <div className="flex items-center justify-end gap-2 font-mono text-xs">
                          {balanceDue > 0 && (
                            <span className="text-amber-300 font-semibold">
                              {isMy ? "ကျန်" : "Due"}: {formatMMK(balanceDue)}
                            </span>
                          )}
                          <span
                            className={`font-semibold ${
                              order.profit >= 0
                                ? "text-emerald-400"
                                : "text-rose-400"
                            }`}
                          >
                            {order.profit > 0 ? "+" : ""}
                            {formatMMK(order.profit)}{" "}
                            {isMy ? "အမြတ်" : "profit"}
                          </span>
                        </div>
                      </div>

                      {canReturnMore && (
                        <button
                          type="button"
                          onClick={() => setReturnOrder(order)}
                          className="px-2.5 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-amber-300 border border-[#2C334D] hover:border-amber-500/45 inline-flex items-center gap-1 transition-colors"
                          title={
                            isMy
                              ? "ပစ္စည်းပြန်သွင်းမှတ်တမ်းတင်ရန်"
                              : "Partial or Full Sales Return"
                          }
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isMy ? "ပြန်သွင်း" : "Return"}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setVoucherOrder(order)}
                        className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-rose-300 border border-[#2C334D] hover:border-rose-500/45 inline-flex items-center gap-1.5 transition-colors"
                        title={
                          isMy
                            ? "ဘောင်ချာကြည့်ရန် / ပုံသိမ်းရန်"
                            : "View, Save Image or Print Voucher"
                        }
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{isMy ? "ဘောင်ချာ" : "Voucher"}</span>
                      </button>

                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => {
                          const msg = isMy
                            ? "ဤအရောင်းစာရင်းကို ပယ်ဖျက်ပြီး Stock ပြန်ပေါင်းထည့်မည်လား?"
                            : "Void this sale and restore product stock?";
                          if (!confirm(msg)) return;
                          startTransition(async () => {
                            const res = await deleteSaleAction(order.id);
                            if (res?.error) toast.error(res.error);
                            else
                              toast.success(
                                isMy
                                  ? "အရောင်းစာရင်း ပယ်ဖျက်ပြီးပါပြီ"
                                  : "Sale voided",
                              );
                          });
                        }}
                        className="h-9 w-9 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15"
                        title={isMy ? "ဖျက်မည်" : "Delete Sale"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Line Items Summary */}
                  <div className="pt-2.5 border-t border-[#252B42] space-y-1.5">
                    {order.items.map((it) => {
                      const ret = it.returnedQty ?? 0;
                      const netQty = Math.max(0, it.quantity - ret);
                      const lineProfit = (it.unitPrice - it.unitCost) * netQty;
                      return (
                        <div
                          key={it.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-slate-200 truncate">
                            {it.productName}{" "}
                            <span className="font-mono text-slate-400">
                              ×{netQty} {it.unit || "pcs"}
                            </span>
                            {ret > 0 && (
                              <span className="ml-1.5 font-mono text-[11px] text-amber-300">
                                ({isMy ? "ပြန်သွင်း" : "Returned"}: {ret})
                              </span>
                            )}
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
                              ({lineProfit > 0 ? "+" : ""}
                              {formatMMK(lineProfit)})
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* New Sale Drawer */}
      <BottomDrawer
        open={posOpen}
        onClose={() => setPosOpen(false)}
        title={isMy ? "အရောင်းအသစ် မှတ်တမ်းတင်ရန်" : "Record New Sale"}
        subtitle={
          isMy
            ? "ရက်စွဲ၊ ဝယ်သူ၊ ကုန်ပစ္စည်းများ၊ ပို့ဆောင်ခနှင့် ငွေပေးချေမှု ရွေးချယ်ပါ"
            : "Pick date, customer, items, delivery fee, and payment"
        }
      >
        {products.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            {isMy
              ? "အရောင်းမသွင်းမီ Products စာမျက်နှာတွင် ကုန်ပစ္စည်း အနည်းဆုံး ၁ မျိုး အရင်ထည့်ပါ။"
              : "Please add at least one product in the Products page before recording a sale."}
          </p>
        ) : (
          <form onSubmit={handleSaveSale} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "အရောင်းရက်စွဲ" : "Sale Date"}
                </label>
                <DatePicker value={orderDate} onChange={setOrderDate} />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "ဝယ်သူအမည်" : "Customer"}
                </label>
                <EntityCombobox
                  options={customerOptions}
                  value={selectedCustomerId}
                  onChange={(id) => {
                    setSelectedCustomerId(id);
                    if (id) setNewCustomerName("");
                  }}
                  allowClear
                  placeholder={
                    newCustomerName
                      ? `${isMy ? "အသစ်" : "New"}: ${newCustomerName}`
                      : isMy
                        ? "ဆိုင်လာဝယ်သူ (Walk-in)"
                        : "Walk-in Customer (default)"
                  }
                  searchPlaceholder={
                    isMy
                      ? "ဝယ်သူအမည် ရှာပါ သို့မဟုတ် အသစ်ရိုက်ပါ..."
                      : "Search or type new customer..."
                  }
                  onQuickCreate={(typed) => {
                    setSelectedCustomerId("");
                    setNewCustomerName(typed);
                  }}
                  quickCreateLabel={
                    isMy ? "ဝယ်သူအသစ်အဖြစ် သုံးမည်" : "Use new customer"
                  }
                />
              </div>
            </div>

            {/* Cart Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  {isMy ? "ရောင်းချမည့် ပစ္စည်းများ" : "Sold Products"}
                </label>
                <button
                  type="button"
                  onClick={addLine}
                  className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isMy ? "ပစ္စည်းထပ်ထည့်မည်" : "Add Item"}</span>
                </button>
              </div>

              {lines.map((line) => {
                const prod = productMap.get(line.productId);
                const qty = Math.max(0, Number(line.quantity) || 0);
                const price = Math.max(0, Number(line.unitPrice) || 0);
                const lineProfit = prod
                  ? (price - prod.defaultCostPrice) * qty
                  : 0;
                const totalReq = requestedByProduct.get(line.productId) ?? 0;
                const unitLabel = prod?.unit || "pcs";
                const isOutOfStock = prod ? prod.currentStock <= 0 : false;
                const isOverStock = prod
                  ? !isOutOfStock && totalReq > prod.currentStock
                  : false;

                return (
                  <div
                    key={line.key}
                    className={`p-3 rounded-2xl bg-[#0E111B] border space-y-2.5 ${
                      isOutOfStock || isOverStock
                        ? "border-rose-500/60"
                        : "border-[#282F47]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <EntityCombobox
                          options={productOptions}
                          value={line.productId}
                          onChange={(id) => {
                            const selected = productMap.get(id);
                            if (selected && selected.currentStock <= 0) {
                              toast.error(
                                isMy
                                  ? `"${selected.name}" တွင် လက်ကျန် Stock မရှိတော့ပါ (0 ${
                                      selected.unit || "pcs"
                                    })`
                                  : `"${selected.name}" is out of stock (0 ${
                                      selected.unit || "pcs"
                                    })`,
                              );
                            }
                            updateLine(line.key, {
                              productId: id,
                              unitPrice: selected
                                ? String(selected.defaultSellPrice)
                                : line.unitPrice,
                            });
                          }}
                          placeholder={
                            isMy ? "ကုန်ပစ္စည်း ရွေးပါ..." : "Choose product..."
                          }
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

                    {(isOutOfStock || isOverStock) && prod && (
                      <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs font-medium text-rose-300">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                        <span>
                          {isOutOfStock
                            ? isMy
                              ? `လက်ကျန် Stock မရှိတော့ပါ (0 ${unitLabel})`
                              : `Out of stock (0 ${unitLabel})`
                            : isMy
                              ? `လက်ကျန် Stock မလုံလောက်ပါ (လက်ကျန် ${prod.currentStock} ${unitLabel} သာရှိသည်)`
                              : `Insufficient stock (only ${prod.currentStock} ${unitLabel} available)`}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <span className="block text-[11px] text-slate-400 mb-1">
                          {isMy
                            ? `အရေအတွက် (${unitLabel})`
                            : `Quantity (${unitLabel})`}
                        </span>
                        <Input
                          type="number"
                          required
                          min={1}
                          value={line.quantity}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            const num = Number(nextVal) || 0;
                            if (
                              prod &&
                              prod.currentStock > 0 &&
                              num > prod.currentStock
                            ) {
                              toast.warning(
                                isMy
                                  ? `"${prod.name}" လက်ကျန် ${prod.currentStock} ${unitLabel} သာရှိပါသည်`
                                  : `Only ${prod.currentStock} ${unitLabel} of "${prod.name}" available`,
                              );
                            }
                            updateLine(line.key, { quantity: nextVal });
                          }}
                          className="rounded-xl bg-[#171B2B] border-[#2B324B] font-mono text-slate-100"
                        />
                      </div>

                      <div>
                        <span className="block text-[11px] text-slate-400 mb-1">
                          {isMy
                            ? "တစ်ခုချင်း ရောင်းဈေး (MMK)"
                            : "Unit Sell Price (MMK)"}
                        </span>
                        <Input
                          type="number"
                          required
                          min={0}
                          value={line.unitPrice}
                          onChange={(e) =>
                            updateLine(line.key, { unitPrice: e.target.value })
                          }
                          className="rounded-xl bg-[#171B2B] border-[#2B324B] font-mono text-slate-100"
                        />
                      </div>
                    </div>

                    {prod && (
                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#1D2234]">
                        <span className="text-slate-400">
                          {isMy ? "လက်ကျန်" : "Available"}:{" "}
                          <span
                            className={`font-mono font-semibold ${
                              prod.currentStock <= 0
                                ? "text-rose-400"
                                : "text-slate-200"
                            }`}
                          >
                            {prod.currentStock} {unitLabel}
                          </span>
                        </span>
                        <span
                          className={`font-mono font-semibold ${
                            lineProfit >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }`}
                        >
                          {isMy ? "အမြတ်" : "Item Profit"}:{" "}
                          {lineProfit > 0 ? "+" : ""}
                          {formatMMK(lineProfit)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Discount & Delivery Fee */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "လျှော့ဈေး (MMK)" : "Discount (MMK)"}
                </label>
                <Input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "ပို့ဆောင်ခ (MMK)" : "Delivery Fee (MMK)"}
                </label>
                <Input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "မှတ်ချက် (ထည့်လိုကထည့်ပါ)" : "Note (Optional)"}
              </label>
              <Input
                placeholder={
                  isMy
                    ? "ပို့ရမည့်လိပ်စာ / မှတ်ချက်..."
                    : "Delivery address / remark (optional)"
                }
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
              />
            </div>

            {/* Payment Status & Amount */}
            <div className="space-y-3 pt-1">
              <label className="block text-xs font-semibold text-slate-300">
                {isMy ? "ငွေပေးချေမှု အခြေအနေ" : "Payment Status"}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: "FULL",
                      label: isMy ? "လက်ငင်းအပြည့်" : "Full Paid",
                    },
                    {
                      id: "PARTIAL",
                      label: isMy ? "တစ်ဝက်ပေး" : "Partial Paid",
                    },
                    {
                      id: "UNPAID",
                      label: isMy ? "အကြွေး" : "Unpaid (Credit)",
                    },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaidMode(m.id)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                      paidMode === m.id
                        ? "bg-rose-500/20 text-rose-200 border-rose-500/50"
                        : "bg-[#0E111B] text-slate-400 border-[#2B324B] hover:text-slate-200"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {paidMode === "PARTIAL" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {isMy ? "ယခုပေးချေငွေ (MMK)" : "Paid Amount Now (MMK)"}
                  </label>
                  <Input
                    type="number"
                    required
                    min={1}
                    max={cartGrandTotal}
                    placeholder={
                      isMy ? "ယခုပေးချေငွေ ထည့်ပါ..." : "Enter partial amount..."
                    }
                    value={partialPaidInput}
                    onChange={(e) => setPartialPaidInput(e.target.value)}
                    className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
                  />
                </div>
              )}

              {computedPaidNow > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {isMy ? "ငွေလက်ခံရရှိသည့် နည်းလမ်း" : "Received Via"}
                  </label>
                  <PaymentMethodPicker
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                  />
                </div>
              )}
            </div>

            {/* Live Profit & Due Summary Box */}
            <div className="rounded-2xl bg-[#0E111B] border border-[#2B324B] p-4 space-y-2 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>{isMy ? "ပစ္စည်းတန်ဖိုး စုစုပေါင်း" : "Product Subtotal"}</span>
                <span className="font-mono text-slate-200">
                  {formatMMK(cartSubtotal)}
                </span>
              </div>
              {cartDeliveryFee > 0 && (
                <div className="flex justify-between text-sky-300">
                  <span>{isMy ? "ပို့ဆောင်ခ" : "Delivery Fee"}</span>
                  <span className="font-mono">
                    +{formatMMK(cartDeliveryFee)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>
                  {isMy ? "စုစုပေါင်း ကျသင့်ငွေ" : "Total Billed Amount"}
                </span>
                <span className="font-mono font-bold text-sm text-white">
                  {formatMMK(cartGrandTotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>{isMy ? "ယခုပေးချေငွေ" : "Paid Now"}</span>
                <span className="font-mono text-emerald-300">
                  {formatMMK(computedPaidNow)}
                </span>
              </div>
              {computedDue > 0 && (
                <div className="flex justify-between text-amber-300 font-semibold">
                  <span>
                    {isMy ? "အကြွေးစာရင်းသို့ ပေါင်းမည့်ငွေ" : "Added to Customer Due"}
                  </span>
                  <span className="font-mono">{formatMMK(computedDue)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#252B42] font-bold text-sm">
                <span className="text-emerald-300">
                  {isMy ? "အကြမ်းဖျင်း အမြတ်ငွေ" : "Product Gross Profit"}
                </span>
                <span
                  className={`font-mono ${
                    cartEstimatedProfit >= 0
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                >
                  {cartEstimatedProfit > 0 ? "+" : ""}
                  {formatMMK(cartEstimatedProfit)}
                </span>
              </div>
            </div>

            <SubmitButton
              loading={isPending}
              disabled={lines.length === 0}
              loadingText={
                isMy ? "ဘောင်ချာဖြတ်နေပါသည်..." : "Recording sale..."
              }
            >
              {isMy ? "အရောင်းစာရင်း သိမ်းမည်" : "Complete Sale"}
            </SubmitButton>
          </form>
        )}
      </BottomDrawer>

      {/* Partial Sales Return Modal */}
      <SalesReturnModal
        order={returnOrder}
        todayISO={todayISO}
        onClose={() => setReturnOrder(null)}
      />

      {/* Customer Voucher Modal */}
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