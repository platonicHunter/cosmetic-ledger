import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ unauthorized: true }, { status: 401 });
    }

    if (user.role !== "USER") {
      return NextResponse.json({
        banners: [],
        billingDue: 0,
        subscriptionEndsAt: null,
      });
    }

    const [dbUser, announcements] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: {
          isActive: true,
          monthlyFee: true,
          paidAmount: true,
          subscriptionEndsAt: true,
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

    if (!dbUser) {
      return NextResponse.json({ unauthorized: true }, { status: 401 });
    }

    const todayISO = getTodayYangonISO();
    const isDisabled = !dbUser.isActive;
    const isExpired = Boolean(
      dbUser.subscriptionEndsAt && dbUser.subscriptionEndsAt < todayISO,
    );

    if (isDisabled || isExpired) {
      return NextResponse.json(
        {
          disabled: isDisabled,
          expired: isExpired,
          banners: [],
          billingDue: 0,
          subscriptionEndsAt: dbUser.subscriptionEndsAt ?? null,
        },
        { status: 403 },
      );
    }

    const billingDue = Math.max(0, dbUser.monthlyFee - dbUser.paidAmount);
    const banners = announcements.map((a) => ({
      id: a.id,
      message: a.message,
      type: a.type,
      isDirect: Boolean(a.targetUserId),
    }));

    return NextResponse.json({
      banners,
      billingDue,
      subscriptionEndsAt: dbUser.subscriptionEndsAt ?? null,
    });
  } catch (err) {
    console.error("[GET /api/announcements]", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}
