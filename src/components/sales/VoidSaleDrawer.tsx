"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteSaleAction } from "@/actions/order.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { formatMMK } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import type { SaleOrderRow } from "./SalesClient";
import { AlertTriangle, Trash2 } from "lucide-react";

type Props = {
  order: SaleOrderRow | null;
  onClose: () => void;
};

const VOID_REASON_PRESETS = [
  {
    my: "ဝယ်သူ အော်ဒါဖျက်သိမ်းခြင်း",
    en: "Customer cancelled order",
  },
  {
    my: "ပစ္စည်း / ဈေးနှုန်း မှားရိုက်မိခြင်း",
    en: "Wrong item or price entered",
  },
  {
    my: "ငွေပေးချေမှု အပြောင်းအလဲ",
    en: "Payment method changed",
  },
  {
    my: "စမ်းသပ်ဘောင်ချာ (Test)",
    en: "Test voucher entry",
  },
];

export default function VoidSaleDrawer({ order, onClose }: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [prevOrderId, setPrevOrderId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [isPending, startTransition] = useTransition();

  // Order ပြောင်းတိုင်း Void Reason အကွက်ကို အလိုအလျောက် ရှင်းရန်
  const currentOrderId = order?.id ?? null;
  if (currentOrderId !== prevOrderId) {
    setPrevOrderId(currentOrderId);
    setVoidReason("");
  }

  function handleConfirmVoid(e: React.FormEvent) {
    e.preventDefault();
    if (!order || isPending) return;

    const cleanReason = voidReason.trim();
    if (cleanReason.length < 2) {
      toast.error(
        isMy
          ? "ဘောင်ချာပယ်ဖျက်ရသည့် အကြောင်းအရင်း ထည့်သွင်းပါ"
          : "Please enter a reason for voiding this voucher",
      );
      return;
    }

    startTransition(async () => {
      const res = await deleteSaleAction(order.id, cleanReason);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          isMy
            ? `ဘောင်ချာ #${order.id.slice(-6).toUpperCase()} ပယ်ဖျက်ပြီးပါပြီ`
            : `Voucher #${order.id.slice(-6).toUpperCase()} voided`,
        );
        setVoidReason("");
        onClose();
      }
    });
  }

  const voucherCode = order ? order.id.slice(-6).toUpperCase() : "";

  return (
    <BottomDrawer
      open={Boolean(order)}
      onClose={() => !isPending && onClose()}
      title={
        order
          ? isMy
            ? `ဘောင်ချာ ပယ်ဖျက်ရန် — #${voucherCode}`
            : `Void Sales Voucher — #${voucherCode}`
          : ""
      }
      subtitle={
        order
          ? `${order.customerName} • ${formatDateShort(order.orderDate)} • ${formatMMK(order.totalAmount)}`
          : ""
      }
    >
      {order && (
        <form onSubmit={handleConfirmVoid} className="space-y-4">
          {/* Warning Summary */}
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-rose-300">
                {isMy
                  ? "သတိပြုရန် — ဤဘောင်ချာကို ပယ်ဖျက်ပါက"
                  : "Audit Notice — Voiding This Voucher Will:"}
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-rose-100/90">
                <li>
                  {isMy
                    ? "ရောင်းချထားသော ကုန်ပစ္စည်း အရေအတွက်များ Stock ထဲသို့ အလိုအလျောက် ပြန်ပေါင်းပေးပါမည်။"
                    : "Restore remaining sold item quantities back into inventory stock."}
                </li>
                <li>
                  {isMy
                    ? "ဤဘောင်ချာနှင့် ချိတ်ဆက်ထားသော ငွေပေးချေမှု / ပြန်အမ်းငွေ မှတ်တမ်းများကို ပယ်ဖျက်ပါမည်။"
                    : "Void all customer payment and refund entries linked to this voucher."}
                </li>
              </ul>
            </div>
          </div>

          {/* Quick Reason Chips */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">
              {isMy
                ? "ပယ်ဖျက်ရသည့် အကြောင်းအရင်း (Audit Reason)"
                : "Void Reason (Required for Audit)"}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {VOID_REASON_PRESETS.map((preset) => {
                const text = isMy ? preset.my : preset.en;
                const active = voidReason.trim() === text;
                return (
                  <button
                    key={preset.en}
                    type="button"
                    onClick={() => setVoidReason(text)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition-colors ${
                      active
                        ? "bg-rose-500/20 text-rose-200 border-rose-500/50"
                        : "bg-[#0E111B] hover:bg-[#232940] text-slate-300 border-[#2B324B]"
                    }`}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reason Input */}
          <div>
            <input
              type="text"
              required
              minLength={2}
              placeholder={
                isMy
                  ? "အကြောင်းအရင်း အသေးစိတ် ရိုက်ထည့်ပါ..."
                  : "Enter reason for voiding this sale..."
              }
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="py-2.5 px-4 rounded-2xl bg-[#0E111B] hover:bg-[#1E2438] text-xs sm:text-sm font-semibold text-slate-300 border border-[#2B324B] transition-all"
            >
              {isMy ? "မဖျက်တော့ပါ" : "Cancel"}
            </button>

            <SubmitButton
              variant="danger"
              loading={isPending}
              disabled={voidReason.trim().length < 2}
              loadingText={
                isMy ? "ဘောင်ချာ ပယ်ဖျက်နေပါသည်..." : "Voiding voucher..."
              }
            >
              <Trash2 className="w-4 h-4" />
              <span>{isMy ? "အတည်ပြု ပယ်ဖျက်မည်" : "Confirm Void"}</span>
            </SubmitButton>
          </div>
        </form>
      )}
    </BottomDrawer>
  );
}
