export const PAYMENT_METHODS = [
  {
    value: "CASH",
    label: "Cash",
    shortLabel: "Cash",
    activeClass:
      "bg-emerald-500/15 text-emerald-300 border-emerald-500/50 shadow-[0_0_16px_-4px_rgba(16,185,129,0.35)]",
    badgeClass:
      "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  },
  {
    value: "KPAY",
    label: "KBZPay",
    shortLabel: "KPay",
    activeClass:
      "bg-sky-500/15 text-sky-300 border-sky-500/50 shadow-[0_0_16px_-4px_rgba(14,165,233,0.35)]",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  },
  {
    value: "WAVEPAY",
    label: "WavePay",
    shortLabel: "Wave",
    activeClass:
      "bg-amber-500/15 text-amber-300 border-amber-500/50 shadow-[0_0_16px_-4px_rgba(245,158,11,0.35)]",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  },
  {
    value: "AYAPAY",
    label: "AYA Pay",
    shortLabel: "AYA",
    activeClass:
      "bg-rose-500/15 text-rose-300 border-rose-500/50 shadow-[0_0_16px_-4px_rgba(244,63,94,0.35)]",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/35",
  },
] as const;

export type PaymentMethodValue = (typeof PAYMENT_METHODS)[number]["value"];

export function getPaymentMethodMeta(method: string | null | undefined) {
  if (!method) {
    return {
      value: "UNPAID",
      label: "Unpaid",
      shortLabel: "Unpaid",
      activeClass: "bg-slate-500/15 text-slate-300 border-slate-500/50",
      badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/35",
    };
  }
  return (
    PAYMENT_METHODS.find((m) => m.value === method) ?? {
      value: method,
      label: method,
      shortLabel: method,
      activeClass: "bg-slate-500/15 text-slate-300 border-slate-500/50",
      badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/35",
    }
  );
}

export const ADJUSTMENT_REASONS = [
  { value: "OPENING_STOCK", label: "Opening Stock (+)", direction: 1 },
  { value: "RETURN_IN", label: "Customer Return In (+)", direction: 1 },
  { value: "DAMAGED", label: "Damaged / Broken (-)", direction: -1 },
  { value: "EXPIRED", label: "Expired Stock (-)", direction: -1 },
  { value: "SELF_USE", label: "Tester / Self Use (-)", direction: -1 },
  { value: "GIFT", label: "Free Gift / Promo (-)", direction: -1 },
  { value: "RETURN_OUT", label: "Returned to Supplier (-)", direction: -1 },
] as const;

export type AdjustmentReasonValue = (typeof ADJUSTMENT_REASONS)[number]["value"];

export function formatMMK(amount: number | string | null | undefined): string {
  const numeric = typeof amount === "string" ? Number(amount) : Number(amount ?? 0);
  if (Number.isNaN(numeric)) return "0 Ks";
  return `${Math.round(numeric).toLocaleString("en-US")} Ks`;
}

export const PRODUCT_UNITS = [
  "pcs",
  "box",
  "bottle",
  "pack",
  "set",
  "tube",
  "jar",
  "sheet",
  "pair",
  "dozen",
  "ဗူး",
  "ချောင်း",
  "ထုပ်",
  "ကဒ်",
] as const;