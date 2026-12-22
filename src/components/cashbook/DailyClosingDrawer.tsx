"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  getDailyClosingPreviewAction,
  saveDailyClosingAction,
  deleteDailyClosingAction,
  type DailyClosingPreview,
} from "@/actions/closing.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { formatMMK, PAYMENT_METHODS } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import {
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Loader2,
  Calculator,
} from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  initialPreview: DailyClosingPreview;
};

export default function DailyClosingDrawer({
  open,
  onClose,
  initialPreview,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [prevInitialPreview, setPrevInitialPreview] = useState(initialPreview);
  const [preview, setPreview] = useState<DailyClosingPreview>(initialPreview);
  const [selectedDate, setSelectedDate] = useState(initialPreview.date);
  const [openingCash, setOpeningCash] = useState(
    String(
      initialPreview.existingClosing
        ? initialPreview.existingClosing.openingCash
        : initialPreview.suggestedOpeningCash,
    ),
  );
  const [actualCash, setActualCash] = useState(
    initialPreview.existingClosing
      ? String(initialPreview.existingClosing.actualCash)
      : String(initialPreview.expectedCash),
  );
  const [note, setNote] = useState(initialPreview.existingClosing?.note ?? "");
  const [loadingDate, setLoadingDate] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (initialPreview !== prevInitialPreview) {
    setPrevInitialPreview(initialPreview);
    setPreview(initialPreview);
    setSelectedDate(initialPreview.date);
    setOpeningCash(
      String(
        initialPreview.existingClosing
          ? initialPreview.existingClosing.openingCash
          : initialPreview.suggestedOpeningCash,
      ),
    );
    setActualCash(
      initialPreview.existingClosing
        ? String(initialPreview.existingClosing.actualCash)
        : String(initialPreview.expectedCash),
    );
    setNote(initialPreview.existingClosing?.note ?? "");
  }

  async function handleDateChange(nextDate: string) {
    setSelectedDate(nextDate);
    setLoadingDate(true);
    try {
      const nextPreview = await getDailyClosingPreviewAction(nextDate);
      setPreview(nextPreview);
      const nextOpening = nextPreview.existingClosing
        ? nextPreview.existingClosing.openingCash
        : nextPreview.suggestedOpeningCash;
      setOpeningCash(String(nextOpening));
      setActualCash(
        nextPreview.existingClosing
          ? String(nextPreview.existingClosing.actualCash)
          : String(nextPreview.expectedCash),
      );
      setNote(nextPreview.existingClosing?.note ?? "");
    } catch {
      toast.error(
        isMy
          ? "ရက်စွဲအလိုက် ငွေစာရင်း ဆွဲယူ၍မရပါ"
          : "Failed to load closing figures for date",
      );
    } finally {
      setLoadingDate(false);
    }
  }

  const parsedOpening = Math.max(0, Number(openingCash) || 0);
  const expectedCash =
    parsedOpening +
    preview.cashSalesIn +
    preview.cashOtherIn -
    preview.cashExpensesOut -
    preview.cashOtherOut;
  const parsedActual = Math.max(0, Number(actualCash) || 0);
  const difference = parsedActual - expectedCash;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (isPending || loadingDate) return;

    startTransition(async () => {
      const res = await saveDailyClosingAction({
        date: selectedDate,
        openingCash: parsedOpening,
        actualCash: parsedActual,
        note,
      });

      if (res?.error) {
        toast.error(res.error);
      } else {
        const refreshed = await getDailyClosingPreviewAction(selectedDate);
        setPreview(refreshed);
        toast.success(
          isMy
            ? `${formatDateShort(selectedDate)} အတွက် နေ့ချုပ်စာရင်း သိမ်းပြီးပါပြီ ✓`
            : `Daily cash closing saved for ${formatDateShort(selectedDate)} ✓`,
        );
      }
    });
  }

  function handleDeleteClosing(id: string) {
    if (isPending) return;
    const msg = isMy
      ? "ဤနေ့ချုပ်စာရင်း မှတ်တမ်းကို ဖျက်ရန် သေချာပါသလား?"
      : "Delete this daily closing record?";
    if (!confirm(msg)) return;

    startTransition(async () => {
      const res = await deleteDailyClosingAction(id);
      if (res?.error) {
        toast.error(res.error);
      } else {
        const refreshed = await getDailyClosingPreviewAction(selectedDate);
        setPreview(refreshed);
        toast.success(
          isMy ? "နေ့ချုပ်မှတ်တမ်း ဖျက်ပြီးပါပြီ" : "Daily closing deleted",
        );
      }
    });
  }

  return (
    <BottomDrawer
      open={open}
      onClose={() => !isPending && onClose()}
      title={
        isMy
          ? "ညနေဆိုင်သိမ်း ငွေစာရင်းချုပ် (Daily Closing)"
          : "Daily Cash Closing & Reconciliation"
      }
      subtitle={
        isMy
          ? "အဖွင့်ငွေ + လက်ငင်းအရောင်း - အသုံးစရိတ် နှင့် ငွေသေတ္တာထဲရှိ လက်တွေ့ငွေ တိုက်စစ်ပါ"
          : "Reconcile Opening Cash + Cash Sales - Cash Expenses against counted cash"
      }
    >
      <div className="space-y-5">
        <form onSubmit={handleSave} className="space-y-4">
          {/* Date & Opening Cash */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "စာရင်းချုပ်ရက်စွဲ" : "Closing Date"}
              </label>
              <DatePicker value={selectedDate} onChange={handleDateChange} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "မနက်အဖွင့်ငွေ (Opening Cash)" : "Opening Cash (MMK)"}
              </label>
              <input
                type="number"
                required
                min={0}
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {/* Cash Formula Breakdown */}
          <div className="rounded-2xl bg-[#0E111B] border border-[#2B324B] p-4 space-y-2 text-xs relative">
            {loadingDate && (
              <div className="absolute inset-0 bg-[#0E111B]/80 backdrop-blur-xs rounded-2xl flex items-center justify-center z-10">
                <Loader2 className="w-5 h-5 animate-spin text-rose-400" />
              </div>
            )}

            <div className="flex items-center justify-between pb-1.5 border-b border-[#252B42]">
              <span className="font-semibold text-slate-200 inline-flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-rose-400" />
                <span>
                  {isMy
                    ? "ငွေသား (Cash) တွက်ချက်မှု အသေးစိတ်"
                    : "Cash Drawer Formula Breakdown"}
                </span>
              </span>
              {preview.existingClosing && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                  {isMy ? "သိမ်းပြီးသား ✓" : "Closed ✓"}
                </span>
              )}
            </div>

            <div className="flex justify-between text-slate-300">
              <span>{isMy ? "မနက်အဖွင့်ငွေ (Opening)" : "Opening Cash"}</span>
              <span className="font-mono">{formatMMK(parsedOpening)}</span>
            </div>

            <div className="flex justify-between text-emerald-300">
              <span>
                {isMy
                  ? "+ လက်ငင်းအရောင်း / ဝယ်သူငွေသွင်း"
                  : "+ Cash Sales & Customer In"}
              </span>
              <span className="font-mono">
                +{formatMMK(preview.cashSalesIn)}
              </span>
            </div>

            {preview.cashOtherIn > 0 && (
              <div className="flex justify-between text-emerald-300">
                <span>
                  {isMy
                    ? "+ အရင်းထည့် / Wallet မှထုတ်ငွေ"
                    : "+ Capital / Transfer In (Cash)"}
                </span>
                <span className="font-mono">
                  +{formatMMK(preview.cashOtherIn)}
                </span>
              </div>
            )}

            <div className="flex justify-between text-rose-300">
              <span>{isMy ? "- ငွေသား အသုံးစရိတ်" : "- Cash Expenses"}</span>
              <span className="font-mono">
                -{formatMMK(preview.cashExpensesOut)}
              </span>
            </div>

            {preview.cashOtherOut > 0 && (
              <div className="flex justify-between text-rose-300">
                <span>
                  {isMy
                    ? "- Supplier ချေ / ထုတ်ယူ / ပြန်အမ်းငွေ"
                    : "- Supplier / Drawing / Refund Out"}
                </span>
                <span className="font-mono">
                  -{formatMMK(preview.cashOtherOut)}
                </span>
              </div>
            )}

            <div className="flex justify-between font-bold text-sm text-white pt-2 border-t border-[#252B42]">
              <span>
                {isMy ? "စာရင်းအရ ရှိရမည့် ငွေသား" : "Expected Cash in Drawer"}
              </span>
              <span className="font-mono text-base text-sky-300">
                {formatMMK(expectedCash)}
              </span>
            </div>
          </div>

          {/* Digital Wallets Today Reference */}
          <div className="grid grid-cols-3 gap-2">
            {PAYMENT_METHODS.filter((pm) => pm.value !== "CASH").map((pm) => {
              const amt = preview.channelTotals[pm.value] ?? 0;
              return (
                <div
                  key={pm.value}
                  className="p-2.5 rounded-2xl bg-[#0E111B] border border-[#252B42]"
                >
                  <span
                    className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md border ${pm.badgeClass}`}
                  >
                    {pm.shortLabel}
                  </span>
                  <p className="font-mono text-xs font-bold text-white mt-1 truncate">
                    {formatMMK(amt)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Actual Counted Cash & Difference */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy
                  ? "ငွေသေတ္တာထဲ လက်တွေ့ရေတွက်ရငွေ (Actual Cash)"
                  : "Actual Counted Cash (MMK)"}
              </label>
              <input
                type="number"
                required
                min={0}
                value={actualCash}
                onChange={(e) => setActualCash(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-base font-bold text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div
              className={`px-3.5 py-2.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
                difference === 0
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  : difference > 0
                    ? "bg-sky-500/15 text-sky-300 border-sky-500/40"
                    : "bg-rose-500/15 text-rose-300 border-rose-500/40"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {difference === 0 ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                <span>
                  {difference === 0
                    ? isMy
                      ? "စာရင်းနှင့် လက်တွေ့ငွေ အတိအကျ ကိုက်ညီပါသည်"
                      : "Cash Drawer Balanced"
                    : difference > 0
                      ? isMy
                        ? "ငွေပိုနေပါသည် (Over)"
                        : "Cash Over"
                      : isMy
                        ? "ငွေလိုနေပါသည် (Short)"
                        : "Cash Short"}
                </span>
              </span>
              <span className="font-mono font-bold text-sm">
                {difference > 0 ? "+" : ""}
                {formatMMK(difference)}
              </span>
            </div>
          </div>

          <input
            type="text"
            placeholder={
              isMy
                ? "မှတ်ချက် (ဥပမာ - အကြွေလဲထားသည် / ညနေ ၈ နာရီ ဆိုင်သိမ်း)"
                : "Closing note (optional)"
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />

          <SubmitButton
            variant="emerald"
            loading={isPending}
            loadingText={
              isMy
                ? "နေ့ချုပ်စာရင်း သိမ်းဆည်းနေပါသည်..."
                : "Saving daily closing..."
            }
          >
            {preview.existingClosing
              ? isMy
                ? "နေ့ချုပ်စာရင်း ပြန်လည်ပြင်ဆင်သိမ်းမည်"
                : "Update Daily Closing"
              : isMy
                ? "နေ့ချုပ်စာရင်း အတည်ပြုသိမ်းမည်"
                : "Confirm & Save Daily Closing"}
          </SubmitButton>
        </form>

        {/* Recent Closings History */}
        {preview.recentClosings.length > 0 && (
          <div className="pt-4 border-t border-[#252B42] space-y-2.5">
            <p className="text-xs font-semibold text-slate-300">
              {isMy
                ? "လတ်တလော နေ့ချုပ်မှတ်တမ်းများ"
                : "Recent Daily Closing History"}
            </p>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
              {preview.recentClosings.map((rc) => (
                <div
                  key={rc.id}
                  className="p-3 rounded-2xl bg-[#0E111B] border border-[#252B42] flex items-center justify-between gap-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => handleDateChange(rc.date)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">
                        {formatDateShort(rc.date)}
                      </span>
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                          rc.difference === 0
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                            : rc.difference > 0
                              ? "bg-sky-500/15 text-sky-300 border-sky-500/35"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/35"
                        }`}
                      >
                        {rc.difference === 0
                          ? "OK"
                          : `${rc.difference > 0 ? "+" : ""}${formatMMK(rc.difference)}`}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-400 mt-0.5 truncate">
                      Actual: {formatMMK(rc.actualCash)} • Expected:{" "}
                      {formatMMK(rc.expectedCash)}
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDeleteClosing(rc.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 shrink-0"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </BottomDrawer>
  );
}