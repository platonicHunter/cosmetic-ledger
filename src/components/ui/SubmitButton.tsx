"use client";

import React from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

export type SubmitButtonVariant =
  | "primary"
  | "emerald"
  | "indigo"
  | "amber"
  | "danger"
  | "secondary";

type SubmitButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: string;
  variant?: SubmitButtonVariant;
  fullWidth?: boolean;
};

const VARIANT_CLASSES: Record<SubmitButtonVariant, string> = {
  primary:
    "bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 shadow-lg shadow-rose-950/50",
  emerald:
    "bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/30 shadow-lg shadow-emerald-950/40",
  indigo:
    "bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/30 shadow-lg shadow-indigo-950/40",
  amber:
    "bg-amber-600 hover:bg-amber-500 text-white border border-amber-400/30 shadow-lg shadow-amber-950/40",
  danger:
    "bg-rose-600 hover:bg-rose-500 text-white border border-rose-400/30 shadow-lg shadow-rose-950/50",
  secondary:
    "bg-[#0F121D] hover:bg-[#232940] text-slate-100 border border-[#2C334D]",
};

export function SubmitButton({
  children,
  loading = false,
  loadingText = "လုပ်ဆောင်နေပါသည်...",
  variant = "primary",
  fullWidth = true,
  className = "",
  disabled,
  type = "submit",
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  const isRunning = Boolean(loading || pending);

  return (
    <button
      type={type}
      disabled={disabled || isRunning}
      aria-busy={isRunning}
      className={`
        relative inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3
        text-xs sm:text-sm font-semibold transition-all duration-150
        active:scale-[0.98]
        disabled:opacity-65 disabled:cursor-not-allowed disabled:active:scale-100
        ${VARIANT_CLASSES[variant]}
        ${fullWidth ? "w-full" : ""}
        ${className}
      `}
      {...props}
    >
      {isRunning ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span className="animate-pulse">{loadingText}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}