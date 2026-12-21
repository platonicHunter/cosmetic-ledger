"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createSalesReturnAction } from "@/actions/order.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import type { SaleOrderRow } from "@/components/sales/SalesClient";
import { RotateCcw } from "lucide-react";

const RETURN_REASON_PRESETS = [
  {
    my: "အရောင် / ပစ္စည်း ပြန်လဲလှယ်ခြင်း",
    en: "Shade / item exchange",
  },
  {
    my: "ပစ္စည်းအနာအဆာ / ပျက်စီးပါလာခြင်း",
    en: "Damaged / defective item",
  },
  {
    my: "ဝယ်သူ အော်ဒါပြန်ပို့ခြင်း",
    en: "Customer return",
  },
  {
    my: "ပစ္စည်းမှားထည့်မိခြင်း",
    en: "Wrong item packed",
  },
];

export default function SalesReturnModal({
  order,
  todayISO,
  onClose,
}: {
  order: SaleOrderRow | null;
  todayISO: string;
  onClose: () => void;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [prevOrderId, setPrevOrderId] = useState<string | null>(null);
  const [returnDate, setReturnDate] = useState(todayISO);
  const [refundMethod, setRefundMethod] = useState<PaymentMethodValue>("CASH");
  const [note, setNote] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [isPending, startTransition] = useTransition();

  const currentOrderId = order?.id ?? null;
  if (currentOrderId !== prevOrderId) {
    setPrevOrderId(currentOrderId);
    setReturnDate(todayISO);
    setRefundMethod("CASH");
    setNote("");
    setQtyMap({});
  }

  if (!order) return null;

  const returnableItems = order.items.filter(
    (it) => it.quantity - (it.returnedQty ?? 0) > 0,
  );

  const selectedLines = returnableItems
    .map((it) => {
      const maxQty = it.quantity - (it.returnedQty ?? 0);
      const q = Math.min(maxQty, Math.max(0, qtyMap[it.id] ?? 0));
      return { item: it, quantity: q, total: q * it.unitPrice };
    })
    .filter((l) => l.quantity > 0);

  const returnTotal = selectedLines.reduce((s, l) => s + l.total, 0);
  const ratio =
    order.subtotal > 0 ? Math.min(1, returnTotal / order.subtotal) : 0;
  const discountAdj = Math.min(
    order.discount,
    Math.round(order.discount * ratio),
  );
  const netReturnValue = Math.max(0, returnTotal - discountAdj);
  const unpaidBefore = Math.max(0, order.totalAmount - order.paidAmount);
  const creditReduced = Math.min(unpaidBefore, netReturnValue);
  const cashRefund = Math.min(
    order.paidAmount,
    Math.max(0, netReturnValue - creditReduced),
  );
  const cleanNote = note.trim();
  const isFormValid = returnTotal > 0 && cleanNote.length >= 2;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!order || isPending) return;

    if (selectedLines.length === 0) {
      toast.error(
        isMy
          ? "ပြန်အမ်းမည့် ပစ္စည်းအရေအတွက် ရွေးချယ်ပါ"
          : "Select at least one item to return",
      );
      return;
    }

    if (cleanNote.length < 2) {
      toast.error(
        isMy
          ? "ပစ္စည်းပြန်သွင်းရသည့် အကြောင်းအရင်း (Note) ထည့်သွင်းပါ"
          : "Please enter a return reason / note",
      );
      return;
    }

    startTransition(async () => {
      const res = await createSalesReturnAction({
        orderId: order.id,
        returnDate,
        refundMethod,
        note: cleanNote,
        items: selectedLines.map((l) => ({
          orderItemId: l.item.id,
          quantity: l.quantity,
        })),
      });

      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          isMy
            ? "ပစ္စည်းပြန်သွင်းမှု သိမ်းပြီး Stock ပြန်ပေါင်းပေးပြီးပါပြီ"
            : "Sales return recorded & stock restored",
        );
        setQtyMap({});
        setNote("");
        onClose();
      }
    });
  }

  return (
    <BottomDrawer
      open={Boolean(order)}
      onClose={() => !isPending && onClose()}
      title={`Sales Return — #${order.id.slice(-6).toUpperCase()}`}
      subtitle={
        isMy
          ? `ဝယ်သူ: ${order.customerName} • Stock ပြန်ပေါင်းပြီး လက်ကျန်စာရင်းညှိပေးပါမည်`
          : `Customer: ${order.customerName} • Restores stock & adjusts balance`
      }
    >
      {returnableItems.length === 0 ? (
        <p className="text-sm text-slate-400 py-4 text-center">
          {isMy
            ? "ဤဘောင်ချာမှ ပစ္စည်းအားလုံး ပြန်အမ်းပြီးဖြစ်ပါသည်။"
            : "All items from this voucher have already been returned."}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-300">
              {isMy
                ? "ပြန်သွင်းမည့် ပစ္စည်းနှင့် အရေအတွက် ရွေးပါ"
                : "Select Items & Return Quantity"}
            </label>

            {returnableItems.map((it) => {
              const maxQty = it.quantity - (it.returnedQty ?? 0);
              const val = qtyMap[it.id] ?? 0;

              return (
                <div
                  key={it.id}
                  className="p-3 rounded-2xl bg-[#0E111B] border border-[#282F47] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-xs sm:text-sm text-white truncate">
                      {it.productName}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                      Returnable: {maxQty} {it.unit || "pcs"} ×{" "}
                      {formatMMK(it.unitPrice)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setQtyMap((prev) => ({
                          ...prev,
                          [it.id]: Math.max(0, val - 1),
                        }))
                      }
                      className="w-8 h-8 rounded-xl bg-[#171B2B] border border-[#2C334D] text-slate-200 font-bold"
                    >
                      -
                    </button>
                    <span className="w-8 text-center font-mono text-sm font-bold text-white">
                      {val}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQtyMap((prev) => ({
                          ...prev,
                          [it.id]: Math.min(maxQty, val + 1),
                        }))
                      }
                      className="w-8 h-8 rounded-xl bg-[#171B2B] border border-[#2C334D] text-rose-300 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              {isMy
                ? "ပြန်သွင်းရသည့် အကြောင်းအရင်း (မဖြစ်မနေထည့်ရန်) *"
                : "Reason / Note (Required) *"}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {RETURN_REASON_PRESETS.map((preset) => {
                const text = isMy ? preset.my : preset.en;
                const active = cleanNote === text;
                return (
                  <button
                    key={preset.en}
                    type="button"
                    onClick={() => setNote(text)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors ${
                      active
                        ? "bg-amber-500/20 text-amber-200 border-amber-500/50"
                        : "bg-[#0E111B] hover:bg-[#232940] text-slate-300 border-[#2B324B]"
                    }`}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ပြန်သွင်းရက်စွဲ" : "Return Date"}
              </label>
              <DatePicker value={returnDate} onChange={setReturnDate} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "အကြောင်းအရင်း / မှတ်ချက် *" : "Reason / Note *"}
              </label>
              <input
                type="text"
                required
                minLength={2}
                placeholder={
                  isMy
                    ? "ဥပမာ - အရောင်မှား၍ ပြန်လဲ..."
                    : "e.g. Shade exchange / return"
                }
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#0E111B] border border-[#2B324B] focus:border-amber-500 focus:outline-none rounded-2xl text-sm text-slate-100 h-10"
              />
            </div>
          </div>

          {cashRefund > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy
                  ? "ငွေပြန်အမ်းမည့် အကောင့်"
                  : "Cash Refund Via (ငွေပြန်အမ်းမည့်အကောင့်)"}
              </label>
              <PaymentMethodPicker
                value={refundMethod}
                onChange={setRefundMethod}
              />
            </div>
          )}

          <div className="rounded-2xl bg-[#0E111B] border border-[#2B324B] p-4 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>{isMy ? "ပစ္စည်းတန်ဖိုး" : "Returned Items Subtotal"}</span>
              <span className="font-mono text-slate-200">
                {formatMMK(returnTotal)}
              </span>
            </div>
            {discountAdj > 0 && (
              <div className="flex justify-between text-slate-400">
                <span>
                  {isMy
                    ? "လျှော့ဈေး အချိုးကျနုတ်"
                    : "Prorated Discount Adjustment"}
                </span>
                <span className="font-mono text-rose-300">
                  -{formatMMK(discountAdj)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-200 font-semibold pt-1.5 border-t border-[#252B42]">
              <span>
                {isMy ? "ပြန်သွင်းတန်ဖိုး စုစုပေါင်း" : "Net Return Value"}
              </span>
              <span className="font-mono text-white">
                {formatMMK(netReturnValue)}
              </span>
            </div>
            {creditReduced > 0 && (
              <div className="flex justify-between text-amber-300">
                <span>Deducted from Unpaid Due (အကြွေးထဲမှနုတ်)</span>
                <span className="font-mono">-{formatMMK(creditReduced)}</span>
              </div>
            )}
            {cashRefund > 0 && (
              <div className="flex justify-between text-rose-300 font-bold">
                <span>Cash / Wallet Refund Out (ငွေသားပြန်အမ်း)</span>
                <span className="font-mono">{formatMMK(cashRefund)}</span>
              </div>
            )}
          </div>

          <SubmitButton
            variant="amber"
            loading={isPending}
            disabled={!isFormValid}
            loadingText={
              isMy ? "ပြန်အမ်းစာရင်း သွင်းနေပါသည်..." : "Recording return..."
            }
          >
            <RotateCcw className="w-4 h-4" />
            <span>
              {cleanNote.length < 2 && returnTotal > 0
                ? isMy
                  ? "မှတ်ချက် (Note) အရင်ထည့်ပါ"
                  : "Enter Reason / Note to Confirm"
                : isMy
                  ? "ပြန်အမ်းစာရင်း အတည်ပြုမည်"
                  : "Confirm Return & Restore Stock"}
            </span>
          </SubmitButton>
        </form>
      )}
    </BottomDrawer>
  );
}
