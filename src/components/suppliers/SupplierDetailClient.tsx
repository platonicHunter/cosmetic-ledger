"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  updateSupplierAction,
  createSupplierPaymentAction,
  deleteSupplierPaymentAction,
} from "@/actions/supplier.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  formatMMK,
  getPaymentMethodMeta,
  type PaymentMethodValue,
} from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import { ArrowLeft, Pencil, Wallet, Trash2, Phone } from "lucide-react";

type StockInRow = {
  id: string;
  date: string;
  productName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  note: string | null;
};

type PaymentRow = {
  id: string;
  date: string;
  amount: number;
  paymentMethod: string;
  note: string | null;
};

export default function SupplierDetailClient({
  supplier,
  stockIns,
  payments,
  todayISO,
}: {
  supplier: {
    id: string;
    name: string;
    phone: string | null;
    openingBalance: number;
    note: string | null;
  };
  stockIns: StockInRow[];
  payments: PaymentRow[];
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(supplier.name);
  const [phone, setPhone] = useState(supplier.phone ?? "");
  const [openingBalance, setOpeningBalance] = useState(
    String(supplier.openingBalance),
  );
  const [note, setNote] = useState(supplier.note ?? "");

  const [payOpen, setPayOpen] = useState(false);
  const [payDate, setPayDate] = useState(todayISO);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethodValue>("CASH");
  const [payNote, setPayNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const totalPurchased = stockIns.reduce((s, r) => s + r.totalCost, 0);
  const totalPaid = payments.reduce((s, r) => s + r.amount, 0);
  const balanceDue = supplier.openingBalance + totalPurchased - totalPaid;

  function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      const res = await updateSupplierAction(supplier.id, {
        name,
        phone,
        openingBalance: Number(openingBalance || 0),
        note,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setEditOpen(false);
        toast.success(
          isMy ? "ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ" : "Supplier updated",
        );
      }
    });
  }

  function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      const res = await createSupplierPaymentAction({
        supplierId: supplier.id,
        date: payDate,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        note: payNote,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setPayOpen(false);
        setPayAmount("");
        setPayNote("");
        toast.success(
          isMy ? "ငွေပေးချေမှု သိမ်းပြီးပါပြီ" : "Payment recorded",
        );
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div className="space-y-1">
          <Link
            href="/suppliers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-rose-300 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>
              {isMy ? "ပစ္စည်းသွင်းသူများ စာရင်းသို့" : "Back to Suppliers"}
            </span>
          </Link>
          <h1 className="text-2xl font-bold text-white">{supplier.name}</h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            {supplier.phone && (
              <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                <Phone className="w-3 h-3 text-rose-400" />
                {supplier.phone}
              </span>
            )}
            {supplier.note && <span>{supplier.note}</span>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-slate-200 border border-[#2C334D] rounded-2xl inline-flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{isMy ? "ပြင်ဆင်မည်" : "Edit"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPayDate(todayISO);
              setPayAmount(balanceDue > 0 ? String(balanceDue) : "");
              setPayOpen(true);
            }}
            className="px-4 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl inline-flex items-center gap-1.5"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>{isMy ? "ငွေပေးချေမည်" : "Record Payment"}</span>
          </button>
        </div>
      </div>

      {/* Balance Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">
            {isMy ? "ကနဦးလက်ကျန်" : "Opening Balance"}
          </p>
          <p className="font-mono text-base font-bold text-slate-200 mt-1">
            {formatMMK(supplier.openingBalance)}
          </p>
        </div>
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">
            {isMy ? "အဝယ်စုစုပေါင်း" : "Total Stock-In"}
          </p>
          <p className="font-mono text-base font-bold text-white mt-1">
            {formatMMK(totalPurchased)}
          </p>
        </div>
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">
            {isMy ? "ပေးချေပြီးငွေ" : "Total Paid"}
          </p>
          <p className="font-mono text-base font-bold text-emerald-300 mt-1">
            {formatMMK(totalPaid)}
          </p>
        </div>
        <div className="bg-[#171B2B] border border-amber-500/45 rounded-2xl p-4">
          <p className="text-xs text-slate-400">
            {isMy ? "ပေးရန်ကျန်ငွေ" : "Remaining Payable"}
          </p>
          <p className="font-mono text-base font-bold text-amber-300 mt-1">
            {formatMMK(balanceDue)}
          </p>
        </div>
      </div>

      {/* Two-Column History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fade-up delay-150">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3.5">
          <h2 className="font-bold text-base text-white">
            {isMy
              ? `ပစ္စည်းအဝယ် မှတ်တမ်းများ (${stockIns.length})`
              : `Stock-In Invoices (${stockIns.length})`}
          </h2>
          {stockIns.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">
              {isMy
                ? "ပစ္စည်းအဝယ် မှတ်တမ်း မရှိသေးပါ။"
                : "No stock-in records yet."}
            </p>
          ) : (
            <div className="space-y-2.5">
              {stockIns.map((si) => (
                <div
                  key={si.id}
                  className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-white">
                      {si.productName}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {formatDateShort(si.date)} • {si.quantity} ×{" "}
                      {formatMMK(si.unitCost)}
                    </p>
                    {si.note && (
                      <p className="text-xs text-slate-500 mt-0.5">{si.note}</p>
                    )}
                  </div>
                  <p className="font-mono font-bold text-sm text-slate-100 shrink-0">
                    {formatMMK(si.totalCost)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3.5">
          <h2 className="font-bold text-base text-white">
            {isMy
              ? `ငွေပေးချေပြီး မှတ်တမ်းများ (${payments.length})`
              : `Payments Made (${payments.length})`}
          </h2>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">
              {isMy
                ? "ငွေပေးချေမှု မှတ်တမ်း မရှိသေးပါ။"
                : "No payments recorded yet."}
            </p>
          ) : (
            <div className="space-y-2.5">
              {payments.map((p) => {
                const meta = getPaymentMethodMeta(p.paymentMethod);
                return (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-emerald-300">
                          {formatMMK(p.amount)}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {formatDateShort(p.date)}
                        {p.note ? ` • ${p.note}` : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        const msg = isMy
                          ? "ဤငွေပေးချေမှု မှတ်တမ်းကို ပယ်ဖျက်ရန် သေချာပါသလား?"
                          : "Void this supplier payment?";
                        if (!confirm(msg)) return;
                        startTransition(async () => {
                          const res = await deleteSupplierPaymentAction(p.id);
                          if (res?.error) toast.error(res.error);
                          else
                            toast.success(
                              isMy ? "ပယ်ဖျက်ပြီးပါပြီ" : "Payment voided",
                            );
                        });
                      }}
                      className="p-2 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                      title={isMy ? "ပယ်ဖျက်မည်" : "Void"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Edit Supplier Drawer */}
      <BottomDrawer
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={isMy ? "ပစ္စည်းသွင်းသူ အချက်အလက် ပြင်ဆင်ရန်" : "Edit Supplier"}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder={isMy ? "ဖုန်းနံပါတ်" : "Phone"}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
            />
            <input
              type="number"
              min={0}
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
            />
          </div>
          <input
            type="text"
            placeholder={isMy ? "မှတ်ချက်" : "Note"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <SubmitButton
            loading={isPending}
            loadingText={
              isMy ? "ပြင်ဆင်သိမ်းဆည်းနေပါသည်..." : "Saving changes..."
            }
          >
            {isMy ? "ပြင်ဆင်မှု သိမ်းမည်" : "Save Changes"}
          </SubmitButton>
        </form>
      </BottomDrawer>

      {/* Payment Drawer */}
      <BottomDrawer
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={
          isMy ? `${supplier.name} သို့ ငွေပေးချေရန်` : `Pay ${supplier.name}`
        }
      >
        <form onSubmit={handlePay} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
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
                placeholder={isMy ? "ပမာဏ" : "Amount"}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10"
              />
            </div>
          </div>
          <PaymentMethodPicker value={payMethod} onChange={setPayMethod} />
          <input
            type="text"
            placeholder={isMy ? "မှတ်ချက်" : "Note"}
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <SubmitButton
            variant="emerald"
            loading={isPending}
            loadingText={
              isMy ? "ငွေပေးချေမှု သိမ်းနေပါသည်..." : "Saving payment..."
            }
          >
            {isMy ? "ငွေပေးချေမှု သိမ်းမည်" : "Save Payment"}
          </SubmitButton>
        </form>
      </BottomDrawer>
    </div>
  );
}