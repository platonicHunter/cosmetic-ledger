"use client";

import { useState, useTransition } from "react";
import { loginAction } from "@/actions/auth.actions";
import { useLanguage } from "@/lib/i18n";
import { SubmitButton } from "@/components/ui/SubmitButton";
import {
  Sparkles,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Languages,
} from "lucide-react";

export default function LoginPage() {
  const { lang, setLang } = useLanguage();
  const isMy = lang === "my";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    setError(null);
    startTransition(async () => {
      const res = await loginAction({ username, password });
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#0B0D14] px-4 py-10">
      {/* Ambient Background Glows */}
      <div className="pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-rose-600/20 blur-3xl animate-float-slow" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-112 w-md rounded-full bg-indigo-600/20 blur-3xl animate-float-reverse" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />

      {/* Subtle Matrix Dot Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, #2C334D 1px, transparent 0)",
          backgroundSize: "26px 26px",
        }}
      />

      {/* Elevated Dark Card */}
      <div className="relative z-10 w-full max-w-md animate-fade-up">
        <div className="rounded-3xl border border-[#2E3652] bg-[#151928]/95 backdrop-blur-2xl shadow-[0_28px_70px_-15px_rgba(0,0,0,0.85)] p-7 sm:p-9 transition-colors duration-300 hover:border-[#3D476B]">
          {/* Language Switcher Pill */}
          <div className="flex justify-end mb-3">
            <div className="inline-flex items-center gap-1 rounded-xl bg-[#0E111B] p-1 border border-[#2B324B]">
              <Languages className="w-3.5 h-3.5 text-rose-400 ml-1.5 mr-0.5" />
              <button
                type="button"
                onClick={() => setLang("my")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${lang === "my"
                    ? "bg-rose-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                  }`}
              >
                မြန်မာ
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${lang === "en"
                    ? "bg-rose-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                  }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Brand Header */}
          <div className="text-center mb-8 animate-fade-up delay-75">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-rose-500 via-pink-600 to-indigo-700 text-white border border-rose-400/30 shadow-lg shadow-rose-950/60 transition-transform duration-300 hover:scale-105">
              <img
                src="/favicon-96x96.png"
                alt="Ledger Book Logo"
                className="h-9 w-9 object-contain"
              />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-100">
              Ledger Book
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              {isMy
                ? "အရောင်း၊ ကုန်ပစ္စည်းနှင့် ဆိုင်စာရင်းများ စီမံရန် အကောင့်ဝင်ပါ"
                : "Sign in to manage sales, inventory & accounts"}
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="animate-fade-up delay-150">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                {isMy ? "အကောင့်အမည် သို့မဟုတ် ဖုန်းနံပါတ်" : "Username or Phone"}
              </label>
              <div className="group relative">
                <User className="w-4 h-4 text-slate-500 group-hover:text-slate-300 group-focus-within:text-rose-400 transition-colors absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  autoCapitalize="none"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={
                    isMy ? "အကောင့်အမည် ရိုက်ထည့်ပါ" : "Enter your username"
                  }
                  className="w-full pl-10 pr-4 py-3 text-sm sm:text-base bg-[#0E111B] border border-[#2B324B] hover:border-[#3E486B] rounded-2xl text-slate-100 placeholder:text-slate-500 transition-all duration-200 focus:bg-[#121624] focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15"
                />
              </div>
            </div>

            <div className="animate-fade-up delay-225">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                {isMy ? "စကားဝှက် (Password)" : "Password"}
              </label>
              <div className="group relative">
                <Lock className="w-4 h-4 text-slate-500 group-hover:text-slate-300 group-focus-within:text-rose-400 transition-colors absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-3 text-sm sm:text-base bg-[#0E111B] border border-[#2B324B] hover:border-[#3E486B] rounded-2xl text-slate-100 placeholder:text-slate-500 transition-all duration-200 focus:bg-[#121624] focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 p-1.5 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-[#1E2438] transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="animate-shake text-sm font-medium text-rose-200 bg-rose-500/15 border border-rose-500/40 rounded-2xl px-4 py-3 flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-1 animate-fade-up delay-300">
              <SubmitButton
                loading={isPending}
                loadingText={
                  isMy ? "အကောင့်ဝင်နေပါသည်..." : "Signing in..."
                }
                className="group py-3.5 px-5"
              >
                <span>{isMy ? "အကောင့်ဝင်မည်" : "Sign In"}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </SubmitButton>
            </div>
          </form>

          {/* Footer Security Badge */}
          <div className="mt-7 pt-5 border-t border-[#252B42] flex items-center justify-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>
              {isMy
                ? "လုံခြုံစိတ်ချရသော ဆိုင်သီးသန့် စာရင်းစနစ်"
                : "Encrypted Session • Private Multi-User Workspace"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}