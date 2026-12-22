"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createSaleAction } from "@/actions/order.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import EntityCombobox from "@/components/shared/EntityCombobox";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Input } from "@/components/ui/input";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import type { CartLine, CustomerOption, SellableProduct } from "./types";
import { Plus, X, AlertCircle } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  products: SellableProduct[];
  customers: CustomerOption[];
  todayISO: string;
};

function createLineKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function NewSaleDrawer({
  open,
  onClose,
  products,
  customers,
  todayISO,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [isPending, startTransition] = useTransition();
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

  const [prevOpen, setPrevOpen] = useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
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
                key: createLineKey(),
                productId: firstAvailable.id,
                quantity: "1",
                unitPrice: String(firstAvailable.defaultSellPrice),
              },
            ]
          : [],
      );
    }
  }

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

  function addLine() {
    const firstAvailable =
      products.find((p) => p.currentStock > 0) ?? products[0];
    if (!firstAvailable) return;
    setLines((prev) => [
      ...prev,
      {
        key: createLineKey(),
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
        onClose();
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
    <BottomDrawer
      open={open}
      onClose={() => !isPending && onClose()}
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
                          lineProfit >= 0 ? "text-emerald-400" : "text-rose-400"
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
                  { id: "FULL", label: isMy ? "လက်ငင်းအပြည့်" : "Full Paid" },
                  { id: "PARTIAL", label: isMy ? "တစ်ဝက်ပေး" : "Partial Paid" },
                  { id: "UNPAID", label: isMy ? "အကြွေး" : "Unpaid (Credit)" },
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
              <span>
                {isMy ? "ပစ္စည်းတန်ဖိုး စုစုပေါင်း" : "Product Subtotal"}
              </span>
              <span className="font-mono text-slate-200">
                {formatMMK(cartSubtotal)}
              </span>
            </div>
            {cartDeliveryFee > 0 && (
              <div className="flex justify-between text-sky-300">
                <span>{isMy ? "ပို့ဆောင်ခ" : "Delivery Fee"}</span>
                <span className="font-mono">+{formatMMK(cartDeliveryFee)}</span>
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
                  {isMy
                    ? "အကြွေးစာရင်းသို့ ပေါင်းမည့်ငွေ"
                    : "Added to Customer Due"}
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
            loadingText={isMy ? "ဘောင်ချာဖြတ်နေပါသည်..." : "Recording sale..."}
          >
            {isMy ? "အရောင်းစာရင်း သိမ်းမည်" : "Complete Sale"}
          </SubmitButton>
        </form>
      )}
    </BottomDrawer>
  );
}