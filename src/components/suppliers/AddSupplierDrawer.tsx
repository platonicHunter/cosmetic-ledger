"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createSupplierAction } from "@/actions/supplier.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { SubmitButton } from "@/components/ui/SubmitButton";

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function AddSupplierDrawer({ open, onClose }: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [note, setNote] = useState("");

  function resetForm() {
    setName("");
    setPhone("");
    setOpeningBalance("0");
    setNote("");
  }

  function handleClose() {
    if (isPending) return;
    resetForm();
    onClose();
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;

    startTransition(async () => {
      const res = await createSupplierAction({
        name,
        phone,
        openingBalance: Number(openingBalance || 0),
        note,
      });

      if (res?.error) {
        toast.error(res.error);
      } else {
        resetForm();
        onClose();
        toast.success(
          isMy
            ? "ပစ္စည်းသွင်းသူစာရင်း ထည့်သွင်းပြီးပါပြီ"
            : "Supplier added successfully",
        );
      }
    });
  }

  return (
    <BottomDrawer
      open={open}
      onClose={handleClose}
      title={isMy ? "ပစ္စည်းသွင်းသူ အသစ်ထည့်ရန်" : "Add New Supplier"}
      subtitle={
        isMy
          ? "ပစ္စည်းသွင်းသူ အချက်အလက်နှင့် ကနဦးပေးရန်ကျန်ငွေ (ရှိပါက) ထည့်သွင်းပါ"
          : "Create a supplier profile and optional opening payable balance"
      }
    >
      <form onSubmit={handleCreate} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            {isMy
              ? "ပစ္စည်းသွင်းသူ / ကုမ္ပဏီ အမည်"
              : "Supplier / Distributor Name"}
          </label>
          <input
            type="text"
            required
            placeholder={
              isMy
                ? "ဥပမာ - Sakura Beauty Wholesale"
                : "e.g. Sakura Beauty Wholesale"
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ဖုန်းနံပါတ်" : "Phone Number"}
            </label>
            <input
              type="text"
              placeholder="09..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ကနဦးပေးရန်ကျန်ငွေ (MMK)" : "Opening Balance (MMK)"}
            </label>
            <input
              type="number"
              min={0}
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        <input
          type="text"
          placeholder={
            isMy
              ? "မှတ်ချက် (လိပ်စာ၊ ဘဏ်အကောင့်)"
              : "Note (address, bank account, terms)"
          }
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
        />

        <SubmitButton
          loading={isPending}
          loadingText={
            isMy ? "ပေးသွင်းသူစာရင်း သိမ်းနေပါသည်..." : "Saving supplier..."
          }
        >
          {isMy ? "ပစ္စည်းသွင်းသူ သိမ်းမည်" : "Save Supplier"}
        </SubmitButton>
      </form>
    </BottomDrawer>
  );
}