"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { assertDateUnlocked } from "@/lib/period-lock";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

const methodEnum = z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]);

const cashbookSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  type: z.enum(["TRANSFER", "CAPITAL_IN", "OWNER_DRAWING"]),
  fromMethod: methodEnum.optional(),
  toMethod: methodEnum.optional(),
  amount: z.coerce.number().int().min(1, "Amount must be at least 1 MMK"),
  note: z.string().trim().optional(),
});

export async function createCashbookEntryAction(
  input: z.input<typeof cashbookSchema>,
) {
  const user = await requireUser();
  const parsed = cashbookSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { date, type, fromMethod, toMethod, amount, note } = parsed.data;

  if (type === "TRANSFER") {
    if (!fromMethod || !toMethod) {
      return { error: "Select both source and destination accounts" };
    }
    if (fromMethod === toMethod) {
      return { error: "Source and destination accounts cannot be the same" };
    }
  }

  if (type === "CAPITAL_IN" && !toMethod) {
    return { error: "Select destination wallet/cash account" };
  }

  if (type === "OWNER_DRAWING" && !fromMethod) {
    return { error: "Select source wallet/cash account" };
  }

  try {
    await assertDateUnlocked(user.id, date);

    await prisma.cashbookEntry.create({
      data: {
        userId: user.id,
        date,
        type,
        fromMethod: type === "CAPITAL_IN" ? null : (fromMethod ?? null),
        toMethod: type === "OWNER_DRAWING" ? null : (toMethod ?? null),
        amount,
        note: note || null,
      },
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to save cashbook entry",
    };
  }

  revalidatePath("/cashbook");
  revalidatePath("/");
  return { success: true };
}

export async function deleteCashbookEntryAction(entryId: string) {
  const user = await requireUser();
  const entry = await prisma.cashbookEntry.findFirst({
    where: { id: entryId, userId: user.id, deletedAt: null },
  });
  if (!entry) return { error: "Cashbook entry not found" };

  try {
    await assertDateUnlocked(user.id, entry.date);

    await prisma.cashbookEntry.update({
      where: { id: entryId },
      data: { deletedAt: new Date() },
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to void cashbook entry",
    };
  }

  revalidatePath("/cashbook");
  revalidatePath("/");
  return { success: true };
}
