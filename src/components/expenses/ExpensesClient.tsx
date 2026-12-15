"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createExpenseAction,
  deleteExpenseAction,
} from "@/actions/expense.actions";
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
import { Receipt, Plus, Trash2, Calendar } from "lucide-react";

export type ExpenseRow = {
  id: string;
  date: string;
  title: string;
  amount: number;
  paymentMethod: string;
  note: string | null;
};

const QUICK_TITLES = [
  { en: "Packaging & Boxes", my: "ထုပ်ပိုးပစ္စည်းနှင့် ဘူးခွံများ" },
  { en: "Delivery Fee", my: "ပစ္စည်းပို့ဆောင်ခ" },
  { en: "Facebook / TikTok Ads", my: "Facebook / TikTok ကြော်ငြာခ" },
  { en: "Shop Utilities", my: "ဆိုင်မီတာခ / ရေဖိုး / အင်တာနက်" },
  { en: "Staff / Commission", my: "ဝန်ထမ်းလစာ / ကော်မရှင်" },
];

export default function ExpensesClient({
  expenses,
  todayISO,
}: {
  expenses: ExpenseRow[];
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [addOpen, setAddOpen] = useState(false);
  const [date, setDate] = useState(todayISO);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodValue>("CASH");
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const currentMonth = todayISO.slice(0, 7);
  const monthTotal = expenses
    .filter((e) => e.date.startsWith(currentMonth))
    .reduce((s, e) => s + e.amount, 0);
  const allTotal = expenses.reduce((s, e) => s + e.amount, 0);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      const res = await createExpenseAction({
        date,
        title,
        amount: Number(amount),
        paymentMethod,
        note,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setAddOpen(false);
        setTitle("");
        setAmount("");
        setNote("");
        toast.success(
          isMy ? "အသုံးစရိတ် သိမ်းဆည်းပြီးပါပြီ" : "Expense recorded",
        );
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {isMy ? "ဆိုင်လည်ပတ်မှု အသုံးစရိတ်များ" : "Operating Expenses"}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {isMy
              ? "အသားတင်အမြတ်မှ နုတ်ယူမည့် ထုပ်ပိုးခ၊ ပို့ဆောင်ခ၊ ကြော်ငြာခနှင့် အထွေထွေစရိတ်များ မှတ်တမ်းတင်ပါ"
              : "Track packaging, delivery, ads, and overhead costs deducted from net profit"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDate(todayISO);
            setAddOpen(true);
          }}
          className="px-4 py-2.5 text-xs font-semibold bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl shadow-lg shadow-rose-950/50 inline-flex items-center gap-1.5 self-start sm:self-auto transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>{isMy ? "အသုံးစရိတ် ထည့်မည်" : "Add Expense"}</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">
            {isMy ? "ယခုလ အသုံးစရိတ်" : "This Month Expenses"}
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold text-rose-300 mt-1">
            {formatMMK(monthTotal)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">
            {isMy ? "မှတ်တမ်းတင်ထားသမျှ စုစုပေါင်း" : "Total Recorded Expenses"}
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold text-white mt-1">
            {formatMMK(allTotal)}
          </p>
        </div>
      </div>

      {/* Expense List */}
      <div className="space-y-3 animate-fade-up delay-150">
        {expenses.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center space-y-2">
            <Receipt className="w-8 h-8 text-rose-400 mx-auto" />
            <p className="text-sm text-slate-400">
              {isMy
                ? "အသုံးစရိတ် မှတ်တမ်း မရှိသေးပါ။"
                : "No expenses recorded yet."}
            </p>
          </div>
        ) : (
          expenses.map((exp) => {
            const payMeta = getPaymentMethodMeta(exp.paymentMethod);
            return (
              <div
                key={exp.id}
                className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/45 rounded-2xl p-4 flex items-center justify-between gap-3 transition-all"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-white">
                      {exp.title}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${payMeta.badgeClass}`}
                    >
                      {payMeta.shortLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-rose-400" />
                    <span>{formatDateShort(exp.date)}</span>
                    {exp.note && (
                      <span className="text-slate-400">• {exp.note}</span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-bold text-sm text-rose-300">
                    -{formatMMK(exp.amount)}
                  </span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      const msg = isMy
                        ? "ဤအသုံးစရိတ် မှတ်တမ်းကို ဖျက်ရန် သေချာပါသလား?"
                        : "Delete this expense record?";
                      if (!confirm(msg)) return;
                      startTransition(async () => {
                        const res = await deleteExpenseAction(exp.id);
                        if (res?.error) toast.error(res.error);
                        else
                          toast.success(
                            isMy ? "ဖျက်ပြီးပါပြီ" : "Expense deleted",
                          );
                      });
                    }}
                    className="p-2 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                    title={isMy ? "ဖျက်မည်" : "Delete"}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Expense Drawer */}
      <BottomDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={isMy ? "အသုံးစရိတ် မှတ်တမ်းတင်ရန်" : "Record Operating Expense"}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TITLES.map((preset) => {
              const label = isMy ? preset.my : preset.en;
              return (
                <button
                  key={preset.en}
                  type="button"
                  onClick={() => setTitle(label)}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[#0E111B] hover:bg-[#232940] text-slate-300 border border-[#2B324B]"
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "အသုံးစရိတ် ခေါင်းစဉ်" : "Expense Title"}
            </label>
            <input
              type="text"
              required
              placeholder={
                isMy ? "ဥပမာ - ပစ္စည်းပို့ဆောင်ခ" : "e.g. Delivery charges"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ရက်စွဲ" : "Date"}
              </label>
              <DatePicker value={date} onChange={setDate} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ငွေပမာဏ (MMK)" : "Amount (MMK)"}
              </label>
              <input
                type="number"
                required
                min={1}
                placeholder="5000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ငွေပေးချေသည့် နည်းလမ်း" : "Paid Via"}
            </label>
            <PaymentMethodPicker
              value={paymentMethod}
              onChange={setPaymentMethod}
            />
          </div>

          <input
            type="text"
            placeholder={isMy ? "မှတ်ချက် (ထည့်လိုကထည့်ပါ)" : "Note (optional)"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />

          <SubmitButton
            loading={isPending}
            loadingText={
              isMy ? "အသုံးစရိတ် သိမ်းနေပါသည်..." : "Saving expense..."
            }
          >
            {isMy ? "အသုံးစရိတ် သိမ်းမည်" : "Save Expense"}
          </SubmitButton>
        </form>
      </BottomDrawer>
    </div>
  );
}