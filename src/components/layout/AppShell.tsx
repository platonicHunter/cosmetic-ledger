"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logoutAction } from "@/actions/auth.actions";
import {
  Sparkles,
  LayoutDashboard,
  ShoppingBag,
  Package,
  Truck,
  Receipt,
  ShieldCheck,
  Tags,
  LogOut,
  Landmark,
  Users,
  Settings,
  BarChart3,
  X,
  Loader2,
} from "lucide-react";

type Props = {
  user: { name: string; username: string; role: "ADMIN" | "USER" };
  children: React.ReactNode;
};

export default function AppShell({ user, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [isSigningOut, startSignOut] = useTransition();

  const navItems =
    user.role === "ADMIN"
      ? [
          { href: "/", label: "Overview", icon: LayoutDashboard },
          { href: "/admin/categories", label: "Categories", icon: Tags },
          { href: "/admin/users", label: "Users & Billing", icon: ShieldCheck },
        ]
      : [
          { href: "/", label: "Dashboard", icon: LayoutDashboard },
          { href: "/sales", label: "Sales", icon: ShoppingBag },
          { href: "/customers", label: "Customers", icon: Users },
          { href: "/products", label: "Products", icon: Package },
          { href: "/suppliers", label: "Suppliers", icon: Truck },
          { href: "/expenses", label: "Expenses", icon: Receipt },
          { href: "/cashbook", label: "Cashbook", icon: Landmark },
          { href: "/reports", label: "Reports", icon: BarChart3 },
          { href: "/settings", label: "Settings", icon: Settings },
        ];

  const mobileItems = navItems.slice(0, 5);
  const initials = user.name.slice(0, 2).toUpperCase();

  function handleConfirmSignOut() {
    startSignOut(async () => {
      try {
        await logoutAction();
      } finally {
        router.replace("/login");
        router.refresh();
      }
    });
  }

  return (
    <div className="min-h-screen bg-[#0B0D14] text-slate-100 flex flex-col md:flex-row">
      {/* Desktop & Tablet Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#111420] border-r border-[#262C42] px-4 py-5 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-pink-600 to-indigo-700 text-white border border-rose-400/30 shadow-md shadow-rose-950/60 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base tracking-tight text-slate-100">
                Ledger Book
              </h2>
              <p className="text-[11px] font-medium text-slate-400">
                {user.role === "ADMIN"
                  ? "Admin Control Console"
                  : "Inventory & POS Suite"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-[#171B2B] border border-[#2C334D] hover:border-[#3D476B] transition-colors p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 to-pink-700 text-white text-xs font-bold border border-rose-400/30 shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-100 truncate">
                {user.name}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="font-mono text-[11px] text-slate-400 truncate">
                  @{user.username}
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${
                    user.role === "ADMIN"
                      ? "bg-rose-500/15 text-rose-300 border-rose-500/35"
                      : "bg-indigo-500/15 text-indigo-300 border-indigo-500/35"
                  }`}
                >
                  {user.role}
                </span>
              </div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium border transition-all duration-200 ${
                    active
                      ? "bg-linear-to-r from-rose-600/25 to-pink-600/15 text-white border-rose-500/50 shadow-sm shadow-rose-950/40"
                      : "border-transparent text-slate-400 hover:bg-[#191E30] hover:text-slate-100 hover:border-[#2C3450]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 transition-transform duration-200 ${
                      active
                        ? "text-rose-400"
                        : "text-slate-500 group-hover:text-rose-400 group-hover:scale-110"
                    }`}
                  />
                  <span>{item.label}</span>
                  {active && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185]" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pb-12 md:pb-10">
          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold text-rose-300 bg-[#171B2B] hover:bg-rose-500/20 hover:text-rose-200 border border-[#2C334D] hover:border-rose-500/50 transition-all duration-200"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 pb-24 md:pb-10 bg-[#0B0D14]">
        <header className="md:hidden sticky top-0 z-20 bg-[#111420]/95 backdrop-blur-xl border-b border-[#262C42] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-indigo-700 text-white border border-rose-400/30">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-bold text-sm text-slate-100">Ledger Book</h1>
              <p className="text-[11px] text-slate-400">
                {user.name} • {user.role}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {user.role === "USER" && (
              <>
                <Link
                  href="/cashbook"
                  className={`px-2 py-1 rounded-xl border flex flex-col items-center justify-center transition-colors ${
                    pathname === "/cashbook"
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                      : "bg-[#171B2B] text-slate-300 hover:text-white border-[#2C334D]"
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5" />
                  <span className="text-[9px] font-semibold leading-tight mt-0.5">
                    Cash
                  </span>
                </Link>

                <Link
                  href="/expenses"
                  className={`px-2 py-1 rounded-xl border flex flex-col items-center justify-center transition-colors ${
                    pathname === "/expenses"
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                      : "bg-[#171B2B] text-slate-300 hover:text-white border-[#2C334D]"
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span className="text-[9px] font-semibold leading-tight mt-0.5">
                    Exp
                  </span>
                </Link>

                <Link
                  href="/reports"
                  className={`px-2 py-1 rounded-xl border flex flex-col items-center justify-center transition-colors ${
                    pathname === "/reports"
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                      : "bg-[#171B2B] text-slate-300 hover:text-white border-[#2C334D]"
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span className="text-[9px] font-semibold leading-tight mt-0.5">
                    P&amp;L
                  </span>
                </Link>

                <Link
                  href="/settings"
                  className={`px-2 py-1 rounded-xl border flex flex-col items-center justify-center transition-colors ${
                    pathname === "/settings"
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                      : "bg-[#171B2B] text-slate-300 hover:text-white border-[#2C334D]"
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span className="text-[9px] font-semibold leading-tight mt-0.5">
                    Set
                  </span>
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setSignOutOpen(true)}
              title="Sign Out"
              className="ml-1 p-2 rounded-xl bg-[#171B2B] hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-[#2C334D] transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className={`md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#111420]/95 backdrop-blur-xl border-t border-[#262C42] grid ${
          mobileItems.length <= 3 ? "grid-cols-3" : "grid-cols-5"
        } px-1 py-1.5`}
      >
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-medium transition-all ${
                active ? "text-white font-semibold" : "text-slate-400"
              }`}
            >
              <div
                className={`p-1.5 rounded-xl mb-0.5 border transition-colors ${
                  active
                    ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                    : "border-transparent"
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Sign Out Confirmation Popup Box (Desktop & Mobile) */}
      {signOutOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => !isSigningOut && setSignOutOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#171B2B] border border-[#2C334D] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400 shrink-0">
                  <LogOut className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    အကောင့်မှ ထွက်မည်လား?
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    @{user.username} အကောင့်မှ Sign Out လုပ်ရန် သေချာပါသလား?
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isSigningOut}
                onClick={() => setSignOutOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isSigningOut}
                onClick={() => setSignOutOpen(false)}
                className="py-2.5 px-4 rounded-2xl bg-[#0E111B] hover:bg-[#1E2438] text-xs font-semibold text-slate-300 border border-[#2B324B] transition-all"
              >
                မထွက်ပါ (Cancel)
              </button>

              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleConfirmSignOut}
                className="py-2.5 px-4 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shadow-lg shadow-rose-950/50 transition-all"
              >
                {isSigningOut ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogOut className="w-4 h-4" />
                )}
                <span>ထွက်မည် (Sign Out)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}