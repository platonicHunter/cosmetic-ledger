"use client";

import { PAYMENT_METHODS, type PaymentMethodValue } from "@/lib/constants";
import { Banknote, Smartphone, Wallet, Building2 } from "lucide-react";

type Props = {
  value: PaymentMethodValue;
  onChange: (value: PaymentMethodValue) => void;
  disabled?: boolean;
};

const ICONS: Record<PaymentMethodValue, React.ComponentType<{ className?: string }>> = {
  CASH: Banknote,
  KPAY: Smartphone,
  WAVEPAY: Wallet,
  AYAPAY: Building2,
};

export default function PaymentMethodPicker({
  value,
  onChange,
  disabled = false,
}: Props) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {PAYMENT_METHODS.map((method) => {
        const Icon = ICONS[method.value];
        const isSelected = value === method.value;

        return (
          <button
            key={method.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(method.value)}
            className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-semibold border transition-all duration-200 disabled:opacity-50 ${
              isSelected
                ? method.activeClass
                : "bg-[#0E111B] text-slate-400 border-[#2B324B] hover:bg-[#1C2134] hover:text-slate-200 hover:border-[#3E486B]"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{method.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}