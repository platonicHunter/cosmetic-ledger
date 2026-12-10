"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createSalesReturnAction } from "@/actions/order.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import type { SaleOrderRow } from "@/components/sales/SalesClient";
import { RotateCcw, Loader2 } from "lucide-react";

export default function SalesReturnModal({
  order,
  todayISO,
  onClose,
}: {
  order: SaleOrderRow | null;
  todayISO: string;
  onClose: () => void;
}) {
  const [returnDate, setReturnDate] = useState(todayISO);
  const [refundMethod, setRefundMethod] = useState<PaymentMethodValue>("CASH");
  const [note, setNote] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [isPending, startTransition] = useTransition();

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
  const unpaidBefore = Math.max(0, order.totalAmount - order.paidAmount);
  const creditReduced = Math.min(unpaidBefore, returnTotal);
  const cashRefund = Math.max(0, returnTotal - creditReduced);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!order || selectedLines.length === 0) {
      toast.error("ပြန်အမ်းမည့် ပစ္စည်းအရေအတွက် ရွေးချယ်ပါ");
      return;
    }

    startTransition(async () => {
      const res = await createSalesReturnAction({
        orderId: order.id,
        returnDate,
        refundMethod,
        note,
        items: selectedLines.map((l) => ({
          orderItemId: l.item.id,
          quantity: l.quantity,
        })),
      });

      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Sales return recorded & stock restored");
        setQtyMap({});
        setNote("");
        onClose();
      }
    });
  }

  return (
    <BottomDrawer
      open={Boolean(order)}
      onClose={onClose}
      title={`Sales Return — #${order.id.slice(-6).toUpperCase()}`}
      subtitle={`Customer: ${order.customerName} • Restores stock & adjusts balance`}
    >
      {returnableItems.length === 0 ? (
        <p className="text-sm text-slate-400 py-4 text-center">
          ဤဘောက်ချာမှ ပစ္စည်းအားလုံး ပြန်အမ်းပြီးဖြစ်ပါသည်။
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-300">
              Select Items &amp; Return Quantity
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Return Date
              </label>
              <DatePicker value={returnDate} onChange={setReturnDate} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Reason / Note
              </label>
              <input
                type="text"
                placeholder="e.g. Shade exchange / return"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 h-10"
              />
            </div>
          </div>

          {cashRefund > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Cash Refund Via (ငွေပြန်အမ်းမည့်အကောင့်)
              </label>
              <PaymentMethodPicker
                value={refundMethod}
                onChange={setRefundMethod}
              />
            </div>
          )}

          <div className="rounded-2xl bg-[#0E111B] border border-[#2B324B] p-4 space-y-2 text-xs">
            <div className="flex justify-between text-slate-300 font-semibold">
              <span>Total Return Value</span>
              <span className="font-mono text-white">
                {formatMMK(returnTotal)}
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

          <button
            type="submit"
            disabled={isPending || returnTotal <= 0}
            className="w-full py-3 rounded-2xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            <span>Confirm Return &amp; Restore Stock</span>
          </button>
        </form>
      )}
    </BottomDrawer>
  );
}
