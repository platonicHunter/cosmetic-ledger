"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createCashbookEntryAction,
  deleteCashbookEntryAction,
} from "@/actions/cashbook.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import {
  formatMMK,
  getPaymentMethodMeta,
  type PaymentMethodValue,
} from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import {
  Landmark,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  Calendar,
  Wallet,
} from "lucide-react";

export type ChannelBalance = {
  method: PaymentMethodValue;
  label: string;
  inflows: number;
  outflows: number;
  balance: number;
};

export type CashbookEntryRow = {
  id: string;
  date: string;
  type: string;
  fromMethod: string | null;
  toMethod: string | null;
  amount: number;
  note: string | null;
};

export default function CashbookClient({
  channelBalances,
  entries,
  totalCapitalIn,
  totalOwnerDrawings,
  todayISO,
}: {
  channelBalances: ChannelBalance[];
  entries: CashbookEntryRow[];
  totalCapitalIn: number;
  totalOwnerDrawings: number;
  todayISO: string;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [entryType, setEntryType] = useState<
    "TRANSFER" | "CAPITAL_IN" | "OWNER_DRAWING"
  >("TRANSFER");
  const [date, setDate] = useState(todayISO);
  const [fromMethod, setFromMethod] = useState<PaymentMethodValue>("KPAY");
  const [toMethod, setToMethod] = useState<PaymentMethodValue>("CASH");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const totalCashOnHand = channelBalances.reduce((s, c) => s + c.balance, 0);

  function openModal(type: "TRANSFER" | "CAPITAL_IN" | "OWNER_DRAWING") {
    setEntryType(type);
    setDate(todayISO);
    setFromMethod("KPAY");
    setToMethod("CASH");
    setAmount("");
    setNote("");
    setDrawerOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createCashbookEntryAction({
        date,
        type: entryType,
        fromMethod: entryType === "CAPITAL_IN" ? undefined : fromMethod,
        toMethod: entryType === "OWNER_DRAWING" ? undefined : toMethod,
        amount: Number(amount),
        note,
      });

      if (res?.error) {
        toast.error(res.error);
      } else {
        setDrawerOpen(false);
        toast.success("Cashbook entry recorded");
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Cashbook &amp; Wallet Ledger
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Live closing balances per account, wallet transfers, and owner capital/drawings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openModal("TRANSFER")}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-sky-300 border border-[#2C334D] hover:border-sky-500/45 rounded-2xl inline-flex items-center gap-1.5 transition-all"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
            <span>Transfer</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("CAPITAL_IN")}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-emerald-300 border border-[#2C334D] hover:border-emerald-500/45 rounded-2xl inline-flex items-center gap-1.5 transition-all"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
            <span>+ Capital</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("OWNER_DRAWING")}
            className="px-3.5 py-2.5 text-xs font-semibold bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl inline-flex items-center gap-1.5 transition-all"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Owner Drawing</span>
          </button>
        </div>
      </div>

      {/* Total Cash & Capital/Drawings Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-emerald-500/45 rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Total Cash &amp; Wallets</p>
            <p
              className={`font-mono text-xl font-bold mt-0.5 ${
                totalCashOnHand >= 0 ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {formatMMK(totalCashOnHand)}
            </p>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Owner Capital Injected</p>
          <p className="font-mono text-lg font-bold text-sky-300 mt-1">
            +{formatMMK(totalCapitalIn)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Owner Drawings (Withdrawn)</p>
          <p className="font-mono text-lg font-bold text-amber-300 mt-1">
            -{formatMMK(totalOwnerDrawings)}
          </p>
        </div>
      </div>

      {/* Live Channel Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-150">
        {channelBalances.map((ch) => {
          const meta = getPaymentMethodMeta(ch.method);
          return (
            <div
              key={ch.method}
              className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${meta.badgeClass}`}
                >
                  {ch.label}
                </span>
                <Landmark className="w-4 h-4 text-slate-400" />
              </div>

              <p
                className={`font-mono text-xl font-bold ${
                  ch.balance >= 0 ? "text-white" : "text-rose-400"
                }`}
              >
                {formatMMK(ch.balance)}
              </p>

              <div className="pt-2 border-t border-[#252B42] flex items-center justify-between text-[11px] font-mono">
                <span className="text-emerald-400">
                  In: +{formatMMK(ch.inflows)}
                </span>
                <span className="text-rose-400">
                  Out: -{formatMMK(ch.outflows)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Journal Entries List */}
      <div className="space-y-3 animate-fade-up delay-225">
        <h2 className="font-bold text-base text-white">
          Transfers, Capital &amp; Drawings ({entries.length})
        </h2>

        {entries.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
            <p className="text-sm text-slate-400">
              No wallet transfers, capital injections, or owner drawings recorded yet.
            </p>
          </div>
        ) : (
          entries.map((entry) => {
            const fromMeta = entry.fromMethod
              ? getPaymentMethodMeta(entry.fromMethod)
              : null;
            const toMeta = entry.toMethod
              ? getPaymentMethodMeta(entry.toMethod)
              : null;

            return (
              <div
                key={entry.id}
                className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
                        entry.type === "TRANSFER"
                          ? "bg-sky-500/15 text-sky-300 border-sky-500/35"
                          : entry.type === "CAPITAL_IN"
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/35"
                      }`}
                    >
                      {entry.type === "TRANSFER"
                        ? "INTERNAL TRANSFER"
                        : entry.type === "CAPITAL_IN"
                        ? "OWNER CAPITAL IN"
                        : "OWNER DRAWING"}
                    </span>

                    {fromMeta && (
                      <span className="text-xs font-semibold text-slate-300">
                        From {fromMeta.shortLabel}
                      </span>
                    )}
                    {fromMeta && toMeta && (
                      <span className="text-xs text-slate-500">→</span>
                    )}
                    {toMeta && (
                      <span className="text-xs font-semibold text-slate-200">
                        To {toMeta.shortLabel}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-rose-400" />
                    <span>{formatDateShort(entry.date)}</span>
                    {entry.note && <span>• {entry.note}</span>}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-mono font-bold text-sm ${
                      entry.type === "CAPITAL_IN"
                        ? "text-emerald-300"
                        : entry.type === "OWNER_DRAWING"
                        ? "text-amber-300"
                        : "text-sky-300"
                    }`}
                  >
                    {formatMMK(entry.amount)}
                  </span>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      if (!confirm("Void this cashbook entry?")) return;
                      startTransition(async () => {
                        const res = await deleteCashbookEntryAction(entry.id);
                        if (res?.error) toast.error(res.error);
                        else toast.success("Entry voided");
                      });
                    }}
                    className="p-2 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Cashbook Entry Drawer */}
      <BottomDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          entryType === "TRANSFER"
            ? "Internal Account Transfer (Contra)"
            : entryType === "CAPITAL_IN"
            ? "Record Owner Capital Injection"
            : "Record Owner Drawing (Personal Withdrawal)"
        }
        subtitle={
          entryType === "TRANSFER"
            ? "Move money between Cash, KPay, WavePay, or AYA Pay without affecting profit"
            : entryType === "CAPITAL_IN"
            ? "Add owner capital into shop cash or wallet (not counted as sales)"
            : "Withdraw money for owner personal use (not counted as business expense)"
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Date
              </label>
              <DatePicker value={date} onChange={setDate} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Amount (MMK)
              </label>
              <input
                type="number"
                required
                min={1}
                placeholder="100000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {(entryType === "TRANSFER" || entryType === "OWNER_DRAWING") && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                From Account (ထုတ်ယူမည့်အကောင့်)
              </label>
              <PaymentMethodPicker
                value={fromMethod}
                onChange={setFromMethod}
              />
            </div>
          )}

          {(entryType === "TRANSFER" || entryType === "CAPITAL_IN") && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                To Account (ထည့်သွင်းမည့်အကောင့်)
              </label>
              <PaymentMethodPicker value={toMethod} onChange={setToMethod} />
            </div>
          )}

          <input
            type="text"
            placeholder="Note (e.g. Cash out from KPay agent, Owner personal use)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-semibold rounded-2xl transition-all"
          >
            Save Cashbook Entry
          </button>
        </form>
      </BottomDrawer>
    </div>
  );
}