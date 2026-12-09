import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
  ShoppingBag,
  Package,
  Users,
} from "lucide-react";

export default async function DashboardHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const quickLinks = [
    {
      href: "/sales",
      title: "Sales Records",
      desc: "Record new orders, track payment status & generate vouchers",
      icon: ShoppingBag,
      accent: "bg-rose-500/15 text-rose-400 border-rose-500/35",
      hoverBorder: "hover:border-rose-500/60 hover:shadow-rose-950/40",
    },
    {
      href: "/products",
      title: "Product Inventory",
      desc: "Manage stock levels, cost pricing & stock-in history",
      icon: Package,
      accent: "bg-amber-500/15 text-amber-400 border-amber-500/35",
      hoverBorder: "hover:border-amber-500/60 hover:shadow-amber-950/40",
    },
    {
      href: "/customers",
      title: "Customer Accounts",
      desc: "Track customer balances, credit dues & lump-sum payments",
      icon: Users,
      accent: "bg-emerald-500/15 text-emerald-400 border-emerald-500/35",
      hoverBorder: "hover:border-emerald-500/60 hover:shadow-emerald-950/40",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Hero Banner Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#191D2E] via-[#1C1628] to-[#261423] border border-[#323A58] hover:border-rose-500/50 transition-colors duration-300 p-6 sm:p-8 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6)] animate-fade-up">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-rose-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10131F]/80 border border-rose-500/35 text-xs font-semibold text-rose-300">
              <Sparkles className="w-3.5 h-3.5 text-rose-400" />
              <span>
                {user.role === "ADMIN"
                  ? "Administrator Workspace"
                  : "User Workspace"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome back, {user.name}
            </h1>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              {user.role === "ADMIN"
                ? "Manage your personal sales ledger and provision isolated user accounts for customers from one central workspace."
                : "Your sales, inventory, and customer balances are isolated and secured under your private account."}
            </p>
          </div>

          {user.role === "ADMIN" && (
            <Link
              href="/admin/users"
              className="group inline-flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-sm font-semibold rounded-2xl border border-rose-400/35 shadow-lg shadow-rose-950/60 transition-all duration-200 hover:-translate-y-0.5 shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-rose-200" />
              <span>Manage User Accounts</span>
              <ArrowUpRight className="w-4 h-4 text-rose-200 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-fade-up delay-150">
        {quickLinks.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className={`group bg-[#171B2B] hover:bg-[#1D2236] border border-[#2C334D] ${card.hoverBorder} rounded-3xl p-5 shadow-[0_10px_28px_-8px_rgba(0,0,0,0.55)] hover:shadow-xl transition-all duration-200 hover:-translate-y-1 flex flex-col justify-between gap-4`}
            >
              <div className="flex items-start justify-between">
                <div className={`p-3 rounded-2xl border ${card.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="p-2 rounded-xl bg-[#0F121D] border border-[#282F47] group-hover:border-rose-500/40 group-hover:bg-rose-500/10 transition-colors">
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-rose-400 transition-colors" />
                </div>
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-100 group-hover:text-white transition-colors">
                  {card.title}
                </h3>
                <p className="text-xs text-slate-400 group-hover:text-slate-300 mt-1.5 leading-relaxed transition-colors">
                  {card.desc}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}