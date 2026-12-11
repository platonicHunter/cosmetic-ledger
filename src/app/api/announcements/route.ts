import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "USER") {
    return NextResponse.json({ billingDue: 0, banners: [] });
  }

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

  const billingDue = Math.max(
    0,
    (dbUser?.monthlyFee ?? 0) - (dbUser?.paidAmount ?? 0)
  );

  return NextResponse.json({
    billingDue,
    banners: announcements.map((a) => ({
      id: a.id,
      message: a.message,
      type: a.type,
      isDirect: Boolean(a.targetUserId),
    })),
  });
}