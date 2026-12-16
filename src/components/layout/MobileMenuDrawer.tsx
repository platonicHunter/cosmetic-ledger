"use client";

import Link, { useLinkStatus } from "next/link";
import { X, LogOut, Loader2 } from "lucide-react";

export type AppNavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSignOutClick: () => void;
  user: { name: string; username: string; role: "ADMIN" | "USER" };
  items: AppNavItem[];
  pathname: string;
  lang: "my" | "en";
  signOutLabel: string;
};

function DrawerLinkIndicator({ active }: { active: boolean }) {
  const { pending } = useLinkStatus();
  if (pending) {
    return (
      <Loader2 className="ml-auto w-3.5 h-3.5 animate-spin text-rose-400 shrink-0" />
    );
  }
  if (active) {
    return (
      <span className="ml-auto h-2 w-2 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185]" />
    );
  }
  return null;
}

export default function MobileMenuDrawer({
  open,
  onClose,
  onSignOutClick,
  user,
  items,
  pathname,
  lang,
  signOutLabel,
}: Props) {
  if (!open) return null;

  const initials = user.name.slice(0, 2).toUpperCase();

  return (
    <div className="lg:hidden fixed inset-0 z-50">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="fixed inset-y-0 right-0 flex w-72 max-w-[82vw] flex-col bg-[#111420] border-l border-[#262C42] shadow-2xl">
        {/* Drawer Header & User Card */}
        <div className="flex items-center justify-between gap-2 border-b border-[#262C42] px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-rose-600 to-pink-700 text-white text-xs font-bold border border-rose-400/30 shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-100 truncate">
                {user.name}
              </p>
              <p className="font-mono text-[11px] text-slate-400 truncate">
                @{user.username}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#171B2B] border border-[#2C334D] text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Secondary Navigation Links */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {lang === "my" ? "အခြားမီနူးများ" : "More Menu"}
          </p>

          {items.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-medium border transition-all ${
                  active
                    ? "bg-linear-to-r from-rose-600/25 to-pink-600/15 text-white border-rose-500/50"
                    : "border-transparent text-slate-300 hover:bg-[#191E30] hover:text-white"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-rose-400" : "text-slate-400"
                  }`}
                />
                <span className="truncate">{item.label}</span>
                <DrawerLinkIndicator active={active} />
              </Link>
            );
          })}
        </div>

        {/* Drawer Footer: Sign Out */}
        <div className="border-t border-[#262C42] p-3 pb-6">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOutClick();
            }}
            className="w-full flex items-center justify-center gap-2.5 px-3.5 py-3 rounded-2xl text-sm font-semibold text-rose-300 bg-[#171B2B] hover:bg-rose-500/20 border border-[#2C334D] hover:border-rose-500/50 transition-all active:scale-[0.98]"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{signOutLabel}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
