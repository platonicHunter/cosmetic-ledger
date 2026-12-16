"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createStockAdjustmentAction } from "@/actions/stock.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import EntityCombobox from "@/components/shared/EntityCombobox";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Input } from "@/components/ui/input";
import { formatMMK } from "@/lib/constants";
import type { ProductRow } from "./types";

type Props = {
  open: boolean;
  onClose: () => void;
  initialProductId?: string;
  activeProducts: ProductRow[];
  todayISO: string;
};

export default function StockAdjustDrawer({
  open,
  onClose,
  initialProductId,
  activeProducts,
  todayISO,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [isPending, startTransition] = useTransition();
  const [adjProductId, setAdjProductId] = useState("");
  const [adjDate, setAdjDate] = useState(todayISO);
  const [adjReason, setAdjReason] = useState<
    "DAMAGED" | "EXPIRED" | "INTERNAL_USE" | "CORRECTION"
  >("DAMAGED");
  const [adjDirection, setAdjDirection] = useState<"MINUS" | "PLUS">("MINUS");
  const [adjQty, setAdjQty] = useState("1");
  const [adjNote, setAdjNote] = useState("");

  const [prevKey, setPrevKey] = useState("CLOSED");
  const currentKey = open ? (initialProductId ?? "DEFAULT") : "CLOSED";
  if (currentKey !== prevKey) {
    setPrevKey(currentKey);
    if (open) {
      const target =
        activeProducts.find((p) => p.id === initialProductId) ??
        activeProducts[0];
      setAdjProductId(target?.id ?? "");
      setAdjDate(todayISO);
      setAdjReason("DAMAGED");
      setAdjDirection("MINUS");
      setAdjQty("1");
      setAdjNote("");
    }
  }

  const productOptions = activeProducts.map((p) => ({
    id: p.id,
    label: p.name,
    sublabel: `Cost: ${formatMMK(p.defaultCostPrice)}`,
    badge: `Stock: ${p.currentStock} ${p.unit}`,
  }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    const rawQty = Math.abs(Number(adjQty) || 0);
    const signedQty =
      adjReason === "CORRECTION" && adjDirection === "PLUS" ? rawQty : -rawQty;

    startTransition(async () => {
      const res = await createStockAdjustmentAction({
        productId: adjProductId,
        date: adjDate,
        quantity: signedQty,
        reason: adjReason,
        note: adjNote,
      });
      if (res?.error) toast.error(res.error);
      else {
        onClose();
        toast.success(
          isMy ? "စာရင်းညှိ သိမ်းဆည်းပြီးပါပြီ" : "Stock adjustment saved",
        );
      }
    });
  }

  return (
    <BottomDrawer
      open={open}
      onClose={() => !isPending && onClose()}
      title={isMy ? "Stock စာရင်းညှိရန်" : "Stock Adjustment"}
      subtitle={
        isMy
          ? "ပျက်စီး၊ ရက်လွန်၊ ဆိုင်သုံး နှင့် စာရင်းကိုက်ညှိခြင်းများ မှတ်တမ်းတင်ပါ"
          : "Record damaged, expired, internal shop use, or count correction"
      }
    >
      {activeProducts.length === 0 ? (
        <p className="text-sm text-slate-400 py-4">
          {isMy
            ? "စာရင်းမညှိမီ ကုန်ပစ္စည်း အရင်ထည့်ပါ။"
            : "Add a product first before recording adjustments."}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ကုန်ပစ္စည်း" : "Product"}
            </label>
            <EntityCombobox
              options={productOptions}
              value={adjProductId}
              onChange={setAdjProductId}
              placeholder={isMy ? "ပစ္စည်းရွေးပါ..." : "Choose product..."}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ရက်စွဲ" : "Date"}
              </label>
              <DatePicker value={adjDate} onChange={setAdjDate} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "အကြောင်းအရင်း" : "Reason"}
              </label>
              <select
                value={adjReason}
                onChange={(e) =>
                  setAdjReason(
                    e.target.value as
                      | "DAMAGED"
                      | "EXPIRED"
                      | "INTERNAL_USE"
                      | "CORRECTION",
                  )
                }
                className="w-full h-10 px-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] text-sm text-slate-100"
              >
                <option value="DAMAGED">
                  {isMy ? "ပျက်စီး (Damaged)" : "Damaged"}
                </option>
                <option value="EXPIRED">
                  {isMy ? "ရက်လွန် (Expired)" : "Expired"}
                </option>
                <option value="INTERNAL_USE">
                  {isMy ? "ဆိုင်သုံး (Internal Use)" : "Internal Use"}
                </option>
                <option value="CORRECTION">
                  {isMy ? "စာရင်းညှိ (Correction)" : "Count Correction"}
                </option>
              </select>
            </div>
          </div>

          {adjReason === "CORRECTION" && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdjDirection("MINUS")}
                className={`py-2 rounded-xl text-xs font-semibold border ${
                  adjDirection === "MINUS"
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                    : "bg-[#0E111B] text-slate-400 border-[#2B324B]"
                }`}
              >
                {isMy ? "- လျှော့မည်" : "- Deduct Stock"}
              </button>
              <button
                type="button"
                onClick={() => setAdjDirection("PLUS")}
                className={`py-2 rounded-xl text-xs font-semibold border ${
                  adjDirection === "PLUS"
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/45"
                    : "bg-[#0E111B] text-slate-400 border-[#2B324B]"
                }`}
              >
                {isMy ? "+ တိုးမည်" : "+ Add Stock"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "အရေအတွက်" : "Quantity"}
              </label>
              <Input
                type="number"
                required
                min={1}
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "မှတ်ချက်" : "Note (Optional)"}
              </label>
              <Input
                value={adjNote}
                onChange={(e) => setAdjNote(e.target.value)}
                placeholder={isMy ? "မှတ်ချက်..." : "Remark..."}
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
              />
            </div>
          </div>

          <SubmitButton
            variant="amber"
            loading={isPending}
            loadingText={
              isMy ? "စာရင်းညှိ သိမ်းနေပါသည်..." : "Saving adjustment..."
            }
          >
            {isMy ? "စာရင်းညှိ သိမ်းမည်" : "Save Adjustment"}
          </SubmitButton>
        </form>
      )}
    </BottomDrawer>
  );
}
