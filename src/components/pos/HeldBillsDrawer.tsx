"use client";

import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { formatMMK } from "@/lib/constants";
import type { HeldBill } from "./useHeldBills";
import { Clock, Play, Trash2, ShoppingBag } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  bills: HeldBill[];
  onResume: (bill: HeldBill) => void;
  onDelete: (id: string) => void;
};

export default function HeldBillsDrawer({
  open,
  onClose,
  bills,
  onResume,
  onDelete,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  return (
    <BottomDrawer
      open={open}
      onClose={onClose}
      title={isMy ? "ခဏသိမ်းထားသော ဘောင်ချာများ" : "Held / Parked Bills"}
      subtitle={
        isMy
          ? "ပြန်ခေါ်မည့် ဘောင်ချာကို နှိပ်၍ ဆက်လက်ရောင်းချနိုင်ပါသည်"
          : "Tap Resume to restore items back into the POS cart"
      }
    >
      {bills.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <ShoppingBag className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-400">
            {isMy
              ? "ခဏသိမ်းထားသော ဘောင်ချာ မရှိသေးပါ။"
              : "No held bills at the moment."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {bills.map((bill) => (
            <div
              key={bill.id}
              className="rounded-2xl bg-[#0E111B] border border-[#282F47] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-white truncate">
                    {bill.label}
                  </p>
                  <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3 h-3 text-amber-400" />
                    <span>{bill.savedAt}</span>
                    <span>•</span>
                    <span>
                      {bill.items.length} {isMy ? "မျိုး" : "items"}
                    </span>
                  </p>
                </div>

                <p className="font-mono font-bold text-sm text-emerald-300 shrink-0">
                  {formatMMK(bill.totalAmount)}
                </p>
              </div>

              <div className="space-y-1 pt-2 border-t border-[#1E2438]">
                {bill.items.slice(0, 3).map((it, idx) => (
                  <div
                    key={`${bill.id}-${it.productId}-${idx}`}
                    className="flex items-center justify-between text-xs text-slate-300"
                  >
                    <span className="truncate">
                      {it.name}{" "}
                      <span className="font-mono text-slate-400">
                        ×{it.quantity} {it.unit || "pcs"}
                      </span>
                    </span>
                    <span className="font-mono text-slate-400 shrink-0">
                      {formatMMK(it.quantity * it.unitPrice)}
                    </span>
                  </div>
                ))}
                {bill.items.length > 3 && (
                  <p className="text-[11px] text-slate-500">
                    +{bill.items.length - 3}{" "}
                    {isMy ? "မျိုး ထပ်ရှိသေးသည်" : "more items"}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onResume(bill)}
                  className="flex-1 py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isMy ? "ပြန်ခေါ်ပြီး ဆက်ရောင်းမည်" : "Resume Bill"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(bill.id)}
                  className="p-2 rounded-xl bg-[#171B2B] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-[#2C334D] transition-colors"
                  title={isMy ? "ဖျက်မည်" : "Delete"}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </BottomDrawer>
  );
}