"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
};

export default function BottomDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      <div className="relative z-10 w-full sm:max-w-lg bg-[#171B2B] text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-[0_25px_70px_-12px_rgba(0,0,0,0.9)] border border-[#323B59] max-h-[90vh] flex flex-col animate-drawer-up">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#323B59] sm:hidden" />
        <div className="flex items-start justify-between px-5 py-4 border-b border-[#282F47]">
          <div>
            <h3 className="font-bold text-base text-slate-100">{title}</h3>
            {subtitle && (
              <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#232940] border border-transparent hover:border-[#363F5E] transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}