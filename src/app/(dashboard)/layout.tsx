import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AppShell from "@/components/layout/AppShell";
import AnnouncementBanner, {
  type BannerItem,
} from "@/components/dashboard/AnnouncementBanner";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  let billingDue = 0;
  let initialBanners: BannerItem[] = [];

  if (user.role === "USER") {
    const [dbUser, announcements] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: { monthlyFee: true, paidAmount: true },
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

    billingDue = Math.max(
      0,
      (dbUser?.monthlyFee ?? 0) - (dbUser?.paidAmount ?? 0)
    );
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
          />
        </div>
      )}
      {children}
    </AppShell>
  );
}