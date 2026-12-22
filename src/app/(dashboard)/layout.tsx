import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import AppShell from "@/components/layout/AppShell";
import AnnouncementBanner, {
  type BannerItem,
} from "@/components/dashboard/AnnouncementBanner";
import { Lock, PhoneCall, LogOut, RotateCcw } from "lucide-react";

function renderLockScreen({
  shopName,
  isDisabled,
  subscriptionEndsAt,
  billingNote,
}: {
  shopName: string;
  isDisabled: boolean;
  subscriptionEndsAt: string | null;
  billingNote: string | null;
}) {
  return (
    <div className="min-h-screen bg-[#0B0E17] text-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl bg-[#171B2B] border border-rose-500/40 p-7 text-center space-y-4 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-white">
          {isDisabled
            ? "Account Suspended (အကောင့် ယာယီပိတ်ထားပါသည်)"
            : "Subscription Expired (သက်တမ်းကုန်ဆုံးပါပြီ)"}
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          {isDisabled
            ? `သင့်ဆိုင် (${shopName}) အကောင့်ကို Admin မှ ယာယီပိတ်ထားပါသည်။`
            : `သင့်ဆိုင် (${shopName}) ၏ အသုံးပြုခွင့် သက်တမ်း (${subscriptionEndsAt}) ကုန်ဆုံးသွားပြီ ဖြစ်ပါသည်။`}
        </p>
        {billingNote && (
          <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
            မှတ်ချက်: {billingNote}
          </p>
        )}
        <div className="pt-2 flex flex-col gap-3">
          <div className="px-4 py-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] text-xs text-slate-300 inline-flex items-center justify-center gap-2">
            <PhoneCall className="w-4 h-4 text-rose-400" />
            <span>အကောင့်ပြန်ဖွင့်ရန် Admin သို့ ဆက်သွယ်ပေးပါခင်ဗျာ</span>
          </div>
          <a
            href="/api/auth/clear-session"
            className="px-4 py-2.5 rounded-2xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-200 inline-flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>အကောင့်မှထွက်ပြီး Login စာမျက်နှာသို့ ပြန်သွားမည်</span>
          </a>
          <a
            href="/"
            className="text-xs text-slate-400 hover:text-white inline-flex items-center justify-center gap-1.5 pt-0.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ပြန်စစ်ဆေးမည် (Refresh)</span>
          </a>
        </div>
      </div>
    </div>
  );
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/api/auth/clear-session");

  if (!user.isActive && user.role !== "USER") {
    return renderLockScreen({
      shopName: user.name,
      isDisabled: true,
      subscriptionEndsAt: null,
      billingNote: null,
    });
  }

  let billingDue = 0;
  let subscriptionEndsAt: string | null = null;
  let initialBanners: BannerItem[] = [];

  if (user.role === "USER") {
    const [dbUser, announcements] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: {
          isActive: true,
          monthlyFee: true,
          paidAmount: true,
          subscriptionEndsAt: true,
          billingNote: true,
          lastLoginAt: true,
        },
      }),
      prisma.systemAnnouncement.findMany({
        where: {
          isActive: true,
          OR: [{ targetUserId: null }, { targetUserId: user.id }],
        },
        orderBy: [{ targetUserId: "desc" }, { updatedAt: "desc" }],
        select: { id: true, targetUserId: true, message: true, type: true },
      }),
    ]);

    if (!dbUser) redirect("/api/auth/clear-session");

    const todayISO = getTodayYangonISO();
    const isDisabled = !dbUser.isActive;
    const isExpired = Boolean(
      dbUser.subscriptionEndsAt && dbUser.subscriptionEndsAt < todayISO,
    );

    if (isDisabled || isExpired) {
      return renderLockScreen({
        shopName: user.name,
        isDisabled,
        subscriptionEndsAt: dbUser.subscriptionEndsAt ?? null,
        billingNote: dbUser.billingNote ?? null,
      });
    }

    const fiveMinsAgo = Date.now() - 5 * 60 * 1000;
    if (!dbUser.lastLoginAt || dbUser.lastLoginAt.getTime() < fiveMinsAgo) {
      await prisma.user
        .update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        })
        .catch(() => {});
    }

<<<<<<< HEAD
    billingDue = Math.max(
      0,
      (dbUser?.monthlyFee ?? 0) - (dbUser?.paidAmount ?? 0)
    );
    subscriptionEndsAt = dbUser?.subscriptionEndsAt ?? null;
=======
    billingDue = Math.max(0, dbUser.monthlyFee - dbUser.paidAmount);
    subscriptionEndsAt = dbUser.subscriptionEndsAt ?? null;
>>>>>>> eb283a3fd75b04556b4bab34784d92b1c50c11c1
    initialBanners = announcements.map((a) => ({
      id: a.id,
      message: a.message,
      type: a.type,
      isDirect: Boolean(a.targetUserId),
    }));
  }

  return (
    <AppShell user={user}>
      {user.role === "USER" && (
        <div className="max-w-5xl mx-auto mb-5">
          <AnnouncementBanner
            billingDue={billingDue}
            banners={initialBanners}
            subscriptionEndsAt={subscriptionEndsAt}
          />
        </div>
      )}
      {children}
    </AppShell>
  );
}
