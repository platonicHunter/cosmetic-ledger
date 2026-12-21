import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import SettingsClient from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/api/auth/clear-session");
  const isLocked =
    !user.isActive ||
    (user.role === "USER" &&
      Boolean(
        user.subscriptionEndsAt &&
        user.subscriptionEndsAt < getTodayYangonISO(),
      ));
  if (isLocked) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      name: true,
      username: true,
      shopPhone: true,
      shopAddress: true,
      receiptFooter: true,
      accountingLockDate: true,
    },
  });

  if (!dbUser) redirect("/api/auth/clear-session");

  return (
    <SettingsClient
      initialProfile={{
        name: dbUser.name,
        username: dbUser.username,
        shopPhone: dbUser.shopPhone ?? "",
        shopAddress: dbUser.shopAddress ?? "",
        receiptFooter:
          dbUser.receiptFooter ?? "ဝယ်ယူအားပေးမှုကို အထူးကျေးဇူးတင်ပါသည်။",
      }}
      accountingLockDate={dbUser.accountingLockDate ?? null}
      todayISO={getTodayYangonISO()}
    />
  );
}
