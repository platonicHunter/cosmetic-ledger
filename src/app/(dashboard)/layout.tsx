import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import AppShell from "@/components/layout/AppShell";
import AnnouncementBanner, {
  type BannerItem,
} from "@/components/dashboard/AnnouncementBanner";
import { Lock, PhoneCall } from "lucide-react";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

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

    const fiveMinsAgo = Date.now() - 5 * 60 * 1000;
    if (!dbUser?.lastLoginAt || dbUser.lastLoginAt.getTime() < fiveMinsAgo) {
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
    }

    const todayISO = getTodayYangonISO();
    const isExpired = Boolean(
      dbUser?.subscriptionEndsAt && dbUser.subscriptionEndsAt < todayISO
    );
    const isDisabled = dbUser ? !dbUser.isActive : false;

    // Auto-Lock Screen if Suspended or Subscription Expired
    if (isDisabled || isExpired) {
      return (
        <div className="min-h-screen bg-[#0B0E17] text-slate-100 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl bg-[#171B2B] border border-rose-500/40 p-7 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-white">
              {isExpired
                ? "Subscription Expired (သက်တမ်းကုန်ဆုံးပါပြီ)"
                : "Account Suspended (အကောင့် ယာယီပိတ်ထားပါသည်)"}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isExpired
                ? `သင့်ဆိုင် (${user.name}) ၏ အသုံးပြုခွင့် သက်တမ်း (${dbUser?.subscriptionEndsAt}) ကုန်ဆုံးသွားပြီ ဖြစ်ပါသည်။`
                : `သင့်ဆိုင် (${user.name}) အကောင့်ကို Admin မှ ယာယီပိတ်ထားပါသည်။`}
            </p>
            {dbUser?.billingNote && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                Note: {dbUser.billingNote}
              </p>
            )}
            <div className="pt-2 flex flex-col gap-2">
              <div className="px-4 py-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] text-xs text-slate-300 inline-flex items-center justify-center gap-2">
                <PhoneCall className="w-4 h-4 text-rose-400" />
                <span>သက်တမ်းပြန်တိုးရန် Admin သို့ ဆက်သွယ်ပေးပါခင်ဗျာ</span>
              </div>
              <a
                href="/login"
                className="text-xs text-slate-400 hover:text-white underline pt-1"
              >
                Back to Login
              </a>
            </div>
          </div>
        </div>
      );
    }

    billingDue = Math.max(
      0,
      (dbUser?.monthlyFee ?? 0) - (dbUser?.paidAmount ?? 0)
    );
    subscriptionEndsAt = dbUser?.subscriptionEndsAt ?? null;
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