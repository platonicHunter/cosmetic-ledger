"use client";

import { useState, useTransition } from "react";
import {
  createExpenseAction,
  deleteExpenseAction,
} from "@/actions/expense.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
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
  "Packaging & Boxes",
  "Delivery Fee",
  "Facebook / TikTok Ads",
  "Shop Utilities",
  "Staff / Commission",
];

export default function ExpensesClient({
  expenses,
  todayISO,
}: {
  expenses: ExpenseRow[];
  todayISO: string;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [date, setDate] = useState(todayISO);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodValue>("CASH");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentMonth = todayISO.slice(0, 7);
  const monthTotal = expenses
    .filter((e) => e.date.startsWith(currentMonth))
    .reduce((s, e) => s + e.amount, 0);
  const allTotal = expenses.reduce((s, e) => s + e.amount, 0);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await createExpenseAction({
        date,
        title,
        amount: Number(amount),
        paymentMethod,
        note,
      });
      if (res?.error) {
        setMsg({ type: "err", text: res.error });
      } else {
        setAddOpen(false);
        setTitle("");
        setAmount("");
        setNote("");
        setMsg({ type: "ok", text: "Expense recorded" });
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Operating Expenses
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Track packaging, delivery, ads, and overhead costs deducted from net profit
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDate(todayISO);
            setAddOpen(true);
          }}
          className="px-4 py-2.5 text-xs font-semibold bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl shadow-lg shadow-rose-950/50 inline-flex items-center gap-1.5 self-start sm:self-auto transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Add Expense</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">This Month Expenses</p>
          <p className="font-mono text-lg sm:text-xl font-bold text-rose-300 mt-1">
            {formatMMK(monthTotal)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Total Recorded Expenses</p>
          <p className="font-mono text-lg sm:text-xl font-bold text-white mt-1">
            {formatMMK(allTotal)}
          </p>
        </div>
      </div>

      {msg && (
        <div
          className={`text-sm font-medium px-4 py-3 rounded-2xl ${
            msg.type === "ok"
              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
              : "bg-rose-500/15 text-rose-300 border border-rose-500/40"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Expense List */}
      <div className="space-y-3 animate-fade-up delay-150">
        {expenses.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center space-y-2">
            <Receipt className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-400">No expenses recorded yet.</p>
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
                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3 h-3" />
                    <span>{formatDateShort(exp.date)}</span>
                    {exp.note && <span>• {exp.note}</span>}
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
                      if (!confirm("Delete this expense record?")) return;
                      startTransition(async () => {
                        const res = await deleteExpenseAction(exp.id);
                        if (res?.error) setMsg({ type: "err", text: res.error });
                      });
                    }}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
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
        title="Record Operating Expense"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TITLES.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTitle(preset)}
                className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[#0E111B] hover:bg-[#232940] text-slate-300 border border-[#2B324B]"
              >
                {preset}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Expense Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Delivery charges"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-xs text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Amount (MMK)
              </label>
              <input
                type="number"
                required
                min={1}
                placeholder="5000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Paid Via
            </label>
            <PaymentMethodPicker
              value={paymentMethod}
              onChange={setPaymentMethod}
            />
          </div>

          <input
            type="text"
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 text-white font-semibold rounded-2xl"
          >
            Save Expense
          </button>
        </form>
      </BottomDrawer>
    </div>
  );
}