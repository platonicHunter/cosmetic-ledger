"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLanguage();

  useEffect(() => {
    console.error("[DashboardError]", {
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
  }, [error]);

  return (
    <div className="min-h-[65vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl bg-[#171B2B] border border-rose-500/35 p-6 sm:p-8 text-center space-y-5 shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-white">{t.errorTitle}</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {t.errorDesc}
          </p>
          {error.digest && (
            <p className="font-mono text-[11px] text-slate-500 pt-1">
              Ref: {error.digest}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Link
            href="/"
            className="py-2.5 px-4 rounded-2xl bg-[#0E111B] hover:bg-[#1E2438] text-xs font-semibold text-slate-300 border border-[#2B324B] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{t.errorHome}</span>
          </Link>

          <button
            type="button"
            onClick={() => reset()}
            className="py-2.5 px-4 rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shadow-lg shadow-rose-950/50 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.errorRetry}</span>
          </button>
        </div>
      </div>
    </div>
  );
}