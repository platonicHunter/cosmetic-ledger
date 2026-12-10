import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import SettingsClient from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) redirect("/login");

  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      name: true,
      username: true,
      shopPhone: true,
      shopAddress: true,
      receiptFooter: true,
      accountingLockDate: true,
    },
  });

  if (!dbUser) redirect("/login");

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
