"use client";

import { useEffect } from "react";
import { useLanguage } from "@/lib/i18n";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { lang, t } = useLanguage();

  useEffect(() => {
    console.error("[GlobalError]", {
      message: error.message,
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang={lang}>
      <body className="min-h-screen bg-[#0B0D14] text-slate-100 flex items-center justify-center p-4 font-sans antialiased">
        <div className="w-full max-w-md rounded-3xl bg-[#171B2B] border border-[#2C334D] p-6 sm:p-8 text-center space-y-4 shadow-2xl">
          <h1 className="text-lg font-bold text-white">{t.globalErrorTitle}</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            {t.globalErrorDesc}
          </p>
          {error.digest && (
            <p className="font-mono text-[11px] text-slate-500">
              Error ID: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="w-full py-2.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition-colors"
          >
            {t.globalErrorReload}
          </button>
        </div>
      </body>
    </html>
  );
}