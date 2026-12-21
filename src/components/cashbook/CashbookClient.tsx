"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createCashbookEntryAction,
  deleteCashbookEntryAction,
} from "@/actions/cashbook.actions";
import type { DailyClosingPreview } from "@/actions/closing.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import DailyClosingDrawer from "./DailyClosingDrawer";
import { SubmitButton } from "@/components/ui/SubmitButton";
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
  ClipboardCheck,
  CheckCircle2,
} from "lucide-react";

export type WalletSummary = {
  method: PaymentMethodValue;
  label: string;
  badgeClass: string;
  inflow: number;
  outflow: number;
  balance: number;
};

export type CashbookLedgerRow = {
  id: string;
  rawId: string;
  date: string;
  createdAt: string;
  kind:
    | "CUSTOMER_IN"
    | "REFUND_OUT"
    | "SUPPLIER_OUT"
    | "EXPENSE"
    | "TRANSFER"
    | "CAPITAL_IN"
    | "OWNER_DRAWING";
  label: string;
  fromMethod: PaymentMethodValue | null;
  toMethod: PaymentMethodValue | null;
  amount: number;
  note: string | null;
  canVoid: boolean;
};

export default function CashbookClient({
  wallets,
  entries,
  todayISO,
  initialClosingPreview,
}: {
  wallets: WalletSummary[];
  entries: CashbookLedgerRow[];
  todayISO: string;
  initialClosingPreview: DailyClosingPreview;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [filterKind, setFilterKind] = useState<string>("ALL");
  const [closingOpen, setClosingOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Cashbook Action Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [entryType, setEntryType] = useState<
    "TRANSFER" | "CAPITAL_IN" | "OWNER_DRAWING"
  >("TRANSFER");
  const [date, setDate] = useState(todayISO);
  const [fromMethod, setFromMethod] = useState<PaymentMethodValue>("KPAY");
  const [toMethod, setToMethod] = useState<PaymentMethodValue>("CASH");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const totalLiquidBalance = wallets.reduce((s, w) => s + w.balance, 0);
  const todayClosed = initialClosingPreview.existingClosing;

  const visibleEntries = entries.filter((e) => {
    if (filterKind === "ALL") return true;
    return e.kind === filterKind;
  });

  function openEntryDrawer(type: "TRANSFER" | "CAPITAL_IN" | "OWNER_DRAWING") {
    setEntryType(type);
    setDate(todayISO);
    setFromMethod("KPAY");
    setToMethod("CASH");
    setAmount("");
    setNote("");
    setDrawerOpen(true);
  }

  function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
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
        toast.success(
          isMy ? "ငွေစာရင်း သိမ်းဆည်းပြီးပါပြီ" : "Cashbook entry recorded",
        );
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {isMy
              ? "ငွေစာရင်းနှင့် Wallet လက်ကျန်များ"
              : "Cashbook & Wallet Balances"}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {isMy
              ? "Cash၊ KPay၊ Wave နှင့် AYA လက်ကျန်ငွေများနှင့် နေ့စဉ်ဆိုင်သိမ်း ငွေစာရင်းချုပ် စီမံပါ"
              : "Live balances across Cash, KPay, Wave, and AYA with daily cash closing"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setClosingOpen(true)}
            className="px-3.5 py-2.5 text-xs font-semibold bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl shadow-lg shadow-rose-950/50 inline-flex items-center gap-1.5"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>{isMy ? "နေ့ချုပ်ငွေစာရင်း" : "Daily Closing"}</span>
          </button>

          <button
            type="button"
            onClick={() => openEntryDrawer("TRANSFER")}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-sky-300 border border-sky-500/35 rounded-2xl inline-flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>{isMy ? "ငွေလွှဲပြောင်း" : "Transfer"}</span>
          </button>

          <button
            type="button"
            onClick={() => openEntryDrawer("CAPITAL_IN")}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-emerald-300 border border-emerald-500/35 rounded-2xl inline-flex items-center gap-1.5"
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            <span>{isMy ? "အရင်းထည့်" : "Capital In"}</span>
          </button>

          <button
            type="button"
            onClick={() => openEntryDrawer("OWNER_DRAWING")}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-amber-300 border border-amber-500/35 rounded-2xl inline-flex items-center gap-1.5"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>{isMy ? "ကိုယ်ပိုင်ထုတ်ယူ" : "Drawing"}</span>
          </button>
        </div>
      </div>

      {/* Total Liquid Cash Banner + Today Closing Quick Strip + 4 Wallet Cards */}
      <div className="space-y-3.5 animate-fade-up delay-75">
        <div className="bg-linear-to-r from-[#171B2B] to-[#1F243A] border border-[#2F3754] rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400">
                {isMy
                  ? "စုစုပေါင်း လက်ငင်းငွေနှင့် Wallet လက်ကျန်"
                  : "Total Cash & Wallet Balance"}
              </p>
              <p
                className={`font-mono text-2xl sm:text-3xl font-bold mt-0.5 ${
                  totalLiquidBalance >= 0 ? "text-white" : "text-rose-400"
                }`}
              >
                {formatMMK(totalLiquidBalance)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setClosingOpen(true)}
            className={`px-4 py-2.5 rounded-2xl border text-left transition-all ${
              todayClosed
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
                : "bg-[#0E111B]/80 hover:bg-[#151A29] border-[#2C334D] text-slate-200"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold">
              {todayClosed ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ClipboardCheck className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span>
                {todayClosed
                  ? isMy
                    ? "ယနေ့ ငွေစာရင်းချုပ်ပြီး ✓"
                    : "Today's Cash Closed ✓"
                  : isMy
                    ? "ယနေ့ Expected Cash"
                    : "Today's Expected Cash"}
              </span>
            </div>
            <p className="font-mono text-xs text-slate-300 mt-0.5">
              {todayClosed
                ? `Actual: ${formatMMK(todayClosed.actualCash)} (${
                    todayClosed.difference === 0
                      ? "Balanced"
                      : `${todayClosed.difference > 0 ? "+" : ""}${formatMMK(todayClosed.difference)}`
                  })`
                : `${formatMMK(initialClosingPreview.expectedCash)} →`}
            </p>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {wallets.map((w) => (
            <div
              key={w.method}
              className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 space-y-2"
            >
              <span
                className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${w.badgeClass}`}
              >
                {w.label}
              </span>
              <p
                className={`font-mono text-lg sm:text-xl font-bold ${
                  w.balance >= 0 ? "text-white" : "text-rose-400"
                }`}
              >
                {formatMMK(w.balance)}
              </p>
              <div className="flex items-center justify-between text-[11px] font-mono pt-1 border-t border-[#252B42]">
                <span className="text-emerald-400">+{formatMMK(w.inflow)}</span>
                <span className="text-rose-400">-{formatMMK(w.outflow)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 animate-fade-up delay-150">
        {(
          [
            {
              id: "ALL",
              label: isMy
                ? `မှတ်တမ်းအားလုံး (${entries.length})`
                : `All Movements (${entries.length})`,
            },
            {
              id: "CUSTOMER_IN",
              label: isMy ? "အရောင်း / ဝယ်သူငွေသွင်း" : "Sales / Customer In",
            },
            {
              id: "REFUND_OUT",
              label: isMy ? "ပြန်အမ်းငွေ" : "Refunds",
            },
            {
              id: "SUPPLIER_OUT",
              label: isMy ? "ပေးသွင်းသူ ငွေချေ" : "Supplier Paid",
            },
            { id: "EXPENSE", label: isMy ? "အသုံးစရိတ်" : "Expenses" },
            { id: "TRANSFER", label: isMy ? "ငွေလွှဲပြောင်းမှု" : "Transfers" },
            { id: "CAPITAL_IN", label: isMy ? "အရင်းထည့်ငွေ" : "Capital In" },
            {
              id: "OWNER_DRAWING",
              label: isMy ? "ဆိုင်ရှင်ထုတ်ယူငွေ" : "Owner Drawings",
            },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilterKind(f.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              filterKind === f.id
                ? "bg-rose-500/20 text-rose-200 border-rose-500/45"
                : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Ledger Entries */}
      <div className="space-y-2.5 animate-fade-up delay-225">
        {visibleEntries.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
            <p className="text-sm text-slate-400">
              {isMy
                ? "ရွေးချယ်ထားသော အမျိုးအစားအတွက် ငွေစာရင်းမှတ်တမ်း မရှိပါ။"
                : "No cashbook movements match this filter."}
            </p>
          </div>
        ) : (
          visibleEntries.map((row) => {
            const fromMeta = row.fromMethod
              ? getPaymentMethodMeta(row.fromMethod)
              : null;
            const toMeta = row.toMethod
              ? getPaymentMethodMeta(row.toMethod)
              : null;

            const isPositive =
              row.kind === "CUSTOMER_IN" || row.kind === "CAPITAL_IN";
            const isNeutral = row.kind === "TRANSFER";

            return (
              <div
                key={row.id}
                className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-white">
                      {row.label}
                    </span>

                    {fromMeta && (
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${fromMeta.badgeClass}`}
                      >
                        {isMy ? "မှ" : "From"}: {fromMeta.shortLabel}
                      </span>
                    )}

                    {toMeta && (
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${toMeta.badgeClass}`}
                      >
                        {isMy ? "သို့" : "To"}: {toMeta.shortLabel}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-rose-400" />
                      {formatDateShort(row.date)}
                    </span>
                    {row.note && <span>• {row.note}</span>}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`font-mono font-bold text-sm sm:text-base ${
                      isNeutral
                        ? "text-sky-300"
                        : isPositive
                          ? "text-emerald-400"
                          : "text-rose-400"
                    }`}
                  >
                    {isNeutral ? "" : isPositive ? "+" : "-"}
                    {formatMMK(row.amount)}
                  </span>

                  {row.canVoid && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        const msg = isMy
                          ? "ဤငွေစာရင်း မှတ်တမ်းကို ပယ်ဖျက်ရန် သေချာပါသလား?"
                          : "Void this cashbook entry?";
                        if (!confirm(msg)) return;
                        startTransition(async () => {
                          const res = await deleteCashbookEntryAction(
                            row.rawId,
                          );
                          if (res?.error) toast.error(res.error);
                          else
                            toast.success(
                              isMy
                                ? "ငွေစာရင်း မှတ်တမ်း ပယ်ဖျက်ပြီးပါပြီ"
                                : "Cashbook entry voided",
                            );
                        });
                      }}
                      className="p-2 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                      title={isMy ? "ပယ်ဖျက်မည်" : "Void"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Daily Cash Closing Drawer */}
      <DailyClosingDrawer
        open={closingOpen}
        onClose={() => setClosingOpen(false)}
        initialPreview={initialClosingPreview}
      />

      {/* Add Cashbook Entry Drawer */}
      <BottomDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          entryType === "TRANSFER"
            ? isMy
              ? "အကောင့်အချင်းချင်း ငွေလွှဲပြောင်းရန်"
              : "Internal Wallet Transfer"
            : entryType === "CAPITAL_IN"
              ? isMy
                ? "အရင်းအနှီး ထည့်သွင်းငွေ မှတ်တမ်းတင်ရန်"
                : "Record Owner Capital In"
              : isMy
                ? "ဆိုင်ရှင် ကိုယ်ပိုင်ထုတ်ယူငွေ မှတ်တမ်းတင်ရန်"
                : "Record Owner Drawing"
        }
        subtitle={
          isMy
            ? "အရောင်းအမြတ်စာရင်းကို မထိခိုက်စေဘဲ Wallet လက်ကျန်များကို အပ်ဒိတ်လုပ်ပါ"
            : "Update live wallet balances without affecting sales profit"
        }
      >
        <form onSubmit={handleSaveEntry} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "TRANSFER", label: isMy ? "ငွေလွှဲ" : "Transfer" },
                { id: "CAPITAL_IN", label: isMy ? "အရင်းထည့်" : "Capital In" },
                { id: "OWNER_DRAWING", label: isMy ? "ထုတ်ယူ" : "Drawing" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setEntryType(t.id)}
                className={`py-2 rounded-xl text-xs font-semibold border ${
                  entryType === t.id
                    ? "bg-rose-500/20 text-rose-200 border-rose-500/50"
                    : "bg-[#0E111B] text-slate-400 border-[#2B324B]"
                }`}
              >
                {t.label}
              </button>
            ))}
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
                placeholder="50000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10"
              />
            </div>
          </div>

          {entryType !== "CAPITAL_IN" && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ငွေထုတ်မည့် အကောင့်" : "From Account"}
              </label>
              <PaymentMethodPicker
                value={fromMethod}
                onChange={setFromMethod}
              />
            </div>
          )}

          {entryType !== "OWNER_DRAWING" && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ငွေဝင်မည့် အကောင့်" : "To Account"}
              </label>
              <PaymentMethodPicker value={toMethod} onChange={setToMethod} />
            </div>
          )}

          <input
            type="text"
            placeholder={
              isMy
                ? "မှတ်ချက် (ဥပမာ - KPay မှ ငွေသားထုတ်ယူခြင်း)"
                : "Note (e.g. Cash out from KPay, Owner personal withdrawal)"
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />

          <SubmitButton
            loading={isPending}
            loadingText={
              isMy ? "ငွေစာရင်း သိမ်းနေပါသည်..." : "Saving cashbook entry..."
            }
          >
            {isMy ? "ငွေစာရင်း သိမ်းမည်" : "Save Cashbook Entry"}
          </SubmitButton>
        </form>
      </BottomDrawer>
    </div>
  );
}
