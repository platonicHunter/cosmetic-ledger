"use client";

<<<<<<< HEAD
import { useState, useEffect, useCallback } from "react";
=======
import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
>>>>>>> eb283a3fd75b04556b4bab34784d92b1c50c11c1
import { useLanguage } from "@/lib/i18n";
import { formatMMK } from "@/lib/constants";
import { Sparkles, Megaphone, AlertTriangle, BellRing, X } from "lucide-react";

export type BannerItem = {
  id: string;
  message: string;
  type: string;
  isDirect?: boolean;
};

function getYangonTodayISO(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${d}`;
}

<<<<<<< HEAD
function calcDaysLeft(endsAt: string | null | undefined, todayISO: string): number | null {
=======
function calcDaysLeft(
  endsAt: string | null | undefined,
  todayISO: string,
): number | null {
>>>>>>> eb283a3fd75b04556b4bab34784d92b1c50c11c1
  if (!endsAt || !/^\d{4}-\d{2}-\d{2}$/.test(endsAt)) return null;
  const endMs = Date.parse(`${endsAt}T00:00:00Z`);
  const todayMs = Date.parse(`${todayISO}T00:00:00Z`);
  if (Number.isNaN(endMs) || Number.isNaN(todayMs)) return null;
  return Math.round((endMs - todayMs) / 86400000);
}

export default function AnnouncementBanner({
  banners: initialBanners,
  billingDue: initialBillingDue,
  subscriptionEndsAt: initialEndsAt = null,
}: {
  banners: BannerItem[];
  billingDue: number;
  subscriptionEndsAt?: string | null;
}) {
<<<<<<< HEAD
=======
  const router = useRouter();
>>>>>>> eb283a3fd75b04556b4bab34784d92b1c50c11c1
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [banners, setBanners] = useState<BannerItem[]>(initialBanners);
  const [billingDue, setBillingDue] = useState<number>(initialBillingDue);
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState<string | null>(
    initialEndsAt,
  );
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);
  const didTriggerLockRef = useRef(false);

  const fetchLatest = useCallback(async () => {
    try {
      const res = await fetch("/api/announcements", { cache: "no-store" });

      // Session missing or user deleted -> full nav to clear cookie and go to /login
      if (res.status === 401) {
        if (!didTriggerLockRef.current) {
          didTriggerLockRef.current = true;
          window.location.replace("/api/auth/clear-session");
        }
        return;
      }

      // Account disabled or expired -> re-render layout to show Auto-Lock Screen
      if (res.status === 403) {
        if (!didTriggerLockRef.current) {
          didTriggerLockRef.current = true;
          router.refresh();
        }
        return;
      }

      if (!res.ok) return;

      const data = await res.json();
      if (data.disabled || data.expired) {
        if (!didTriggerLockRef.current) {
          didTriggerLockRef.current = true;
          router.refresh();
        }
        return;
      }

      if (Array.isArray(data.banners)) setBanners(data.banners);
      if (typeof data.billingDue === "number") setBillingDue(data.billingDue);
      if ("subscriptionEndsAt" in data) {
        setSubscriptionEndsAt(
          typeof data.subscriptionEndsAt === "string"
            ? data.subscriptionEndsAt
            : null,
        );
      }
    } catch {
      // Ignore silent background polling errors
    }
  }, [router]);

  useEffect(() => {
    const interval = setInterval(fetchLatest, 25000);
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchLatest();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchLatest]);

  const todayISO = getYangonTodayISO();
  const daysLeft = calcDaysLeft(subscriptionEndsAt, todayISO);
  const showBillingBanner =
    billingDue > 0 || (daysLeft !== null && daysLeft <= 7);
  const isUrgent = daysLeft !== null && daysLeft <= 7;

<<<<<<< HEAD
  // စာသားအသစ် ပြင်ပို့လိုက်ရင် အရင်ပိတ်ထားဖူးတဲ့ Banner ပြန်ပေါ်လာစေရန် id + message ဖြင့် မှတ်ထားသည်
=======
>>>>>>> eb283a3fd75b04556b4bab34784d92b1c50c11c1
  const visibleBanners = banners.filter(
    (b) => !dismissedKeys.includes(`${b.id}:${b.message}`),
  );

  if (!showBillingBanner && visibleBanners.length === 0) return null;

  return (
    <div className="space-y-2.5 animate-fade-up">
      {/* 1. Automatic Billing & Expiry Alarm */}
      {showBillingBanner && (
        <div
          className={`rounded-2xl px-4 py-3.5 border flex items-center justify-between gap-3 ${
            isUrgent
              ? "bg-linear-to-r from-rose-600/25 via-rose-500/20 to-amber-500/15 border-rose-500/60 text-rose-100"
              : "bg-linear-to-r from-amber-500/20 via-orange-500/15 to-rose-500/20 border-amber-500/50 text-amber-100"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`p-2 rounded-xl shrink-0 ${
                isUrgent
                  ? "bg-rose-500/25 text-rose-300"
                  : "bg-amber-500/25 text-amber-300"
              }`}
            >
              {isUrgent ? (
                <AlertTriangle className="w-4 h-4 animate-pulse" />
              ) : (
                <BellRing className="w-4 h-4 animate-pulse" />
              )}
            </div>

            <div className="text-xs sm:text-sm leading-relaxed">
              {daysLeft !== null && daysLeft < 0 ? (
                isMy ? (
                  <>
                    <span className="font-bold text-rose-300">
                      သက်တမ်းကုန်ဆုံးပြီး ဖြစ်ပါသည်:{" "}
                    </span>
                    <span className="font-mono font-bold text-white">
                      {subscriptionEndsAt}
                    </span>{" "}
                    တွင် သက်တမ်းကုန်သွားပါပြီ။{" "}
                    {billingDue > 0 && (
                      <>
                        ကျန်ငွေ{" "}
                        <span className="font-mono font-bold text-white underline">
                          {formatMMK(billingDue)}
                        </span>{" "}
                      </>
                    )}
                    ဆက်လက်အသုံးပြုနိုင်ရန် Admin သို့ ဆက်သွယ်ပေးသွင်းပေးပါ။
                  </>
                ) : (
                  <>
                    <span className="font-bold text-rose-300">
                      Subscription Expired:{" "}
                    </span>
                    Ended on{" "}
                    <span className="font-mono font-bold text-white">
                      {subscriptionEndsAt}
                    </span>
                    .{" "}
                    {billingDue > 0 && (
                      <>
                        Due:{" "}
                        <span className="font-mono font-bold text-white underline">
                          {formatMMK(billingDue)}
                        </span>
                        .{" "}
                      </>
                    )}
                    Please contact Admin to continue using the system.
                  </>
                )
              ) : daysLeft === 0 ? (
                isMy ? (
                  <>
                    <span className="font-bold text-rose-300">
                      ယနေ့ သက်တမ်းကုန်ဆုံးပါမည်:{" "}
                    </span>
                    (
                    <span className="font-mono font-bold text-white">
                      {subscriptionEndsAt}
                    </span>
                    ){" "}
                    {billingDue > 0 && (
                      <>
                        ကျန်ငွေ{" "}
                        <span className="font-mono font-bold text-white underline">
                          {formatMMK(billingDue)}
                        </span>{" "}
                      </>
                    )}
                    — မနက်ဖြန်မှစ၍ အကောင့်ယာယီမပိတ်စေရန် Admin သို့
                    ဆက်သွယ်ပေးသွင်းပေးပါ။
                  </>
                ) : (
                  <>
                    <span className="font-bold text-rose-300">
                      Expires Today:{" "}
                    </span>
                    (
                    <span className="font-mono font-bold text-white">
                      {subscriptionEndsAt}
                    </span>
                    ){" "}
                    {billingDue > 0 && (
                      <>
                        Remaining fee{" "}
                        <span className="font-mono font-bold text-white underline">
                          {formatMMK(billingDue)}
                        </span>
                        .{" "}
                      </>
                    )}
                    Please contact Admin today to avoid temporary account lock.
                  </>
                )
              ) : isUrgent && daysLeft !== null ? (
                isMy ? (
                  <>
                    <span className="font-bold text-rose-300">
                      သက်တမ်းကုန်ခါနီး သတိပေးချက်:{" "}
                    </span>
                    {billingDue > 0 ? (
                      <>
                        လစဉ်ကြေး{" "}
                        <span className="font-mono font-bold text-white underline">
                          {formatMMK(billingDue)}
                        </span>{" "}
                        ပေးသွင်းရန်{" "}
                      </>
                    ) : (
                      <>အကောင့် သက်တမ်းကုန်ရန် </>
                    )}
                    <span className="font-mono font-bold text-white">
                      {daysLeft} ရက်သာ
                    </span>{" "}
                    ကျန်ပါတော့သည် (
                    <span className="font-mono text-white">
                      {subscriptionEndsAt}
                    </span>
<<<<<<< HEAD
                    ) — အကောင့်ယာယီမပိတ်စေရန် Admin သို့
                    ဆက်သွယ်ပေးသွင်းပေးပါ။
=======
                    ) — အကောင့်ယာယီမပိတ်စေရန် Admin သို့ ဆက်သွယ်ပေးသွင်းပေးပါ။
>>>>>>> eb283a3fd75b04556b4bab34784d92b1c50c11c1
                  </>
                ) : (
                  <>
                    <span className="font-bold text-rose-300">
                      Expiring Soon:{" "}
                    </span>
                    <span className="font-mono font-bold text-white">
                      {daysLeft} {daysLeft === 1 ? "day" : "days"} left
                    </span>{" "}
                    (
                    <span className="font-mono text-white">
                      {subscriptionEndsAt}
                    </span>
                    ).{" "}
                    {billingDue > 0 && (
                      <>
                        Due:{" "}
                        <span className="font-mono font-bold text-white underline">
                          {formatMMK(billingDue)}
                        </span>
                        .{" "}
                      </>
                    )}
                    Contact Admin to avoid temporary account lock.
                  </>
                )
              ) : isMy ? (
                <>
                  <span className="font-bold text-amber-300">
                    Auto Billing Reminder:{" "}
                  </span>
                  လစဉ်ကြေး ကျန်ငွေ{" "}
                  <span className="font-mono font-bold text-white underline">
                    {formatMMK(billingDue)}
                  </span>{" "}
                  ရှိနေပါသည်။{" "}
                  {subscriptionEndsAt && daysLeft !== null ? (
                    <>
                      <span className="font-mono font-bold text-white">
                        {subscriptionEndsAt} ({daysLeft} ရက်အတွင်း)
                      </span>{" "}
                      မပေးသွင်းပါက အကောင့် အလိုအလျောက် ယာယီပိတ်သွားပါမည်။
                    </>
                  ) : (
                    <>
                      အကောင့်ပုံမှန် ဆက်လက်အသုံးပြုနိုင်ရန် Admin သို့
                      ဆက်သွယ်ပေးသွင်းပေးပါ။
                    </>
                  )}
                </>
              ) : (
                <>
                  <span className="font-bold text-amber-300">
                    Auto Billing Reminder:{" "}
                  </span>
                  Remaining fee{" "}
                  <span className="font-mono font-bold text-white underline">
                    {formatMMK(billingDue)}
                  </span>
                  .{" "}
                  {subscriptionEndsAt && daysLeft !== null ? (
                    <>
                      Pay before{" "}
                      <span className="font-mono font-bold text-white">
                        {subscriptionEndsAt} ({daysLeft} days left)
                      </span>{" "}
                      to avoid temporary account lock.
                    </>
                  ) : (
                    <>Please contact Admin to keep your account active.</>
                  )}
                </>
              )}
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
                  ? "bg-linear-to-r from-rose-500/20 via-pink-500/15 to-purple-500/15 border-rose-500/40 text-rose-100"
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
                    {isMy ? "ဆိုင်သီးသန့်စာ" : "Direct Message"}
                  </span>
                )}
                {b.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDismissedKeys((prev) => [...prev, key])}
              className="p-1 rounded-lg opacity-70 hover:opacity-100 shrink-0"
              title={isMy ? "ပိတ်မည်" : "Close"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
