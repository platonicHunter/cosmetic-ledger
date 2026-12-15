"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createSupplierPaymentAction } from "@/actions/supplier.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import type { SupplierSummary } from "./SuppliersClient";

type Props = {
  target: SupplierSummary | null;
  todayISO: string;
  onClose: () => void;
};

export default function SupplierPaymentDrawer({
  target,
  todayISO,
  onClose,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [isPending, startTransition] = useTransition();
  const [prevTargetId, setPrevTargetId] = useState<string | null>(null);
  const [payDate, setPayDate] = useState(todayISO);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethodValue>("CASH");
  const [payNote, setPayNote] = useState("");

  // Target ပြောင်းတိုင်း Form state ကို အလိုအလျောက် reset လုပ်ရန်
  const currentTargetId = target?.id ?? null;
  if (currentTargetId !== prevTargetId) {
    setPrevTargetId(currentTargetId);
    if (target) {
      setPayDate(todayISO);
      setPayAmount(target.balanceDue > 0 ? String(target.balanceDue) : "");
      setPayMethod("CASH");
      setPayNote("");
    }
  }

  function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!target || isPending) return;

    startTransition(async () => {
      const res = await createSupplierPaymentAction({
        supplierId: target.id,
        date: payDate,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        note: payNote,
      });

      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          isMy
            ? `${target.name} သို့ ငွေပေးချေမှု သိမ်းပြီးပါပြီ`
            : `Payment recorded for ${target.name}`,
        );
        onClose();
      }
    });
  }

  return (
    <BottomDrawer
      open={Boolean(target)}
      onClose={() => !isPending && onClose()}
      title={
        target
          ? isMy
            ? `ငွေပေးချေရန် — ${target.name}`
            : `Pay Supplier — ${target.name}`
          : ""
      }
      subtitle={
        target
          ? target.balanceDue < 0
            ? isMy
              ? `လက်ရှိ ကြိုပေးငွေ: ${formatMMK(Math.abs(target.balanceDue))}`
              : `Current advance credit: ${formatMMK(Math.abs(target.balanceDue))}`
            : isMy
              ? `လက်ရှိ ပေးရန်ကျန်ငွေ: ${formatMMK(target.balanceDue)}`
              : `Current payable balance: ${formatMMK(target.balanceDue)}`
          : ""
      }
    >
      <form onSubmit={handlePay} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ငွေပေးချေရက်စွဲ" : "Payment Date"}
            </label>
            <DatePicker value={payDate} onChange={setPayDate} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ငွေပမာဏ (MMK)" : "Amount (MMK)"}
            </label>
            <input
              type="number"
              required
              min={1}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            {isMy ? "ငွေပေးချေသည့် နည်းလမ်း" : "Payment Method"}
          </label>
          <PaymentMethodPicker value={payMethod} onChange={setPayMethod} />
        </div>

        <input
          type="text"
          placeholder={
            isMy
              ? "မှတ်ချက် / ငွေလွှဲပြေစာ (ထည့်လိုကထည့်ပါ)"
              : "Reference / Transfer note (optional)"
          }
          value={payNote}
          onChange={(e) => setPayNote(e.target.value)}
          className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
        />

        <SubmitButton
          variant="emerald"
          loading={isPending}
          loadingText={
            isMy ? "ငွေပေးချေမှု သိမ်းနေပါသည်..." : "Recording payment..."
          }
        >
          {isMy ? "ငွေပေးချေမှု သိမ်းမည်" : "Save Supplier Payment"}
        </SubmitButton>
      </form>
    </BottomDrawer>
  );
}