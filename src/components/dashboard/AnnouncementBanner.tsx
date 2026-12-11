"use client";

import { useState, useEffect, useCallback } from "react";
import { formatMMK } from "@/lib/constants";
import { Sparkles, Megaphone, AlertTriangle, BellRing, X } from "lucide-react";

export type BannerItem = {
  id: string;
  message: string;
  type: string;
  isDirect?: boolean;
};

export default function AnnouncementBanner({
  banners: initialBanners,
  billingDue: initialBillingDue,
}: {
  banners: BannerItem[];
  billingDue: number;
}) {
  const [banners, setBanners] = useState<BannerItem[]>(initialBanners);
  const [billingDue, setBillingDue] = useState<number>(initialBillingDue);
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);

  const fetchLatest = useCallback(async () => {
    try {
      const res = await fetch("/api/announcements", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.banners)) setBanners(data.banners);
      if (typeof data.billingDue === "number") setBillingDue(data.billingDue);
    } catch {
      // Ignore silent background polling errors
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(fetchLatest, 25000); // 25 စက္ကန့်တစ်ခါ အလိုအလျောက် စစ်မည်
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchLatest();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchLatest]);

  // စာသားအသစ် ပြင်ပို့လိုက်ရင် အရင်ပိတ်ထားဖူးတဲ့ Banner ပြန်ပေါ်လာစေရန် id + message ဖြင့် မှတ်ထားသည်
  const visibleBanners = banners.filter(
    (b) => !dismissedKeys.includes(`${b.id}:${b.message}`)
  );

  if (billingDue <= 0 && visibleBanners.length === 0) return null;

  return (
    <div className="space-y-2.5 animate-fade-up">
      {/* 1. Automatic Billing Alarm */}
      {billingDue > 0 && (
        <div className="rounded-2xl px-4 py-3.5 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-rose-500/20 border border-amber-500/50 text-amber-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-amber-500/25 text-amber-300 shrink-0">
              <BellRing className="w-4 h-4 animate-pulse" />
            </div>
            <div className="text-xs sm:text-sm leading-relaxed">
              <span className="font-bold text-amber-300">
                Auto Billing Reminder:{" "}
              </span>
              လစဉ်ကြေး ပေးသွင်းရန် ကျန်ငွေ{" "}
              <span className="font-mono font-bold text-white underline">
                {formatMMK(billingDue)}
              </span>{" "}
              ရှိနေပါသည်။ အကောင့်ပုံမှန် ဆက်လက်အသုံးပြုနိုင်ရန် Admin သို့ ဆက်သွယ်ပေးသွင်းပေးပါခင်ဗျာ။
            </div>
          </div>
        </div>
      )}

      {/* 2. Admin Broadcast & Shop-Specific Messages */}
      {visibleBanners.map((b) => {
        const isGreeting = b.type === "GREETING";
        const isWarning = b.type === "WARNING";
        const key = `${b.id}:${b.message}`;

        return (
          <div
            key={key}
            className={`rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 transition-all ${
              isWarning
                ? "bg-amber-500/15 border-amber-500/40 text-amber-200"
                : isGreeting
                ? "bg-gradient-to-r from-rose-500/20 via-pink-500/15 to-purple-500/15 border-rose-500/40 text-rose-100"
                : "bg-sky-500/15 border-sky-500/40 text-sky-200"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {isWarning ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              ) : isGreeting ? (
                <Sparkles className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Megaphone className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              <p className="text-xs sm:text-sm font-medium leading-relaxed">
                {b.isDirect && (
                  <span className="mr-1.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/15">
                    Direct Message
                  </span>
                )}
                {b.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDismissedKeys((prev) => [...prev, key])}
              className="p-1 rounded-lg opacity-70 hover:opacity-100 shrink-0"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}