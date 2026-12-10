import { prisma } from "@/lib/prisma";

export async function assertDateUnlocked(userId: string, dateISO: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { accountingLockDate: true },
  });

  if (user?.accountingLockDate && dateISO <= user.accountingLockDate) {
    throw new Error(
      `စာရင်းပိတ်ပြီးသား ကာလဖြစ်ပါသည် (${user.accountingLockDate} အထိ ပိတ်ထားသည်) — Settings တွင် စာရင်းပြန်ဖွင့်မှ ပြင်ဆင်နိုင်ပါမည်`,
    );
  }
}
