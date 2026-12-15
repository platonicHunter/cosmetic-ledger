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

const expenseSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  title: z.string().trim().min(1, "Expense title is required"),
  amount: z.coerce.number().int().min(1, "Amount must be at least 1"),
  paymentMethod: z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]),
  note: z.string().trim().optional(),
});

export async function createExpenseAction(
  input: z.infer<typeof expenseSchema>,
) {
  const user = await requireUser();
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  try {
    await assertDateUnlocked(user.id, parsed.data.date);

    await prisma.expense.create({
      data: {
        userId: user.id,
        date: parsed.data.date,
        title: parsed.data.title,
        amount: parsed.data.amount,
        paymentMethod: parsed.data.paymentMethod,
        note: parsed.data.note || null,
      },
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to record expense",
    };
  }

  revalidatePath("/expenses");
  revalidatePath("/cashbook");
  revalidatePath("/");
  return { success: true };
}

export async function deleteExpenseAction(expenseId: string) {
  const user = await requireUser();
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, userId: user.id, deletedAt: null },
  });
  if (!expense) return { error: "Expense record not found" };

  try {
    await assertDateUnlocked(user.id, expense.date);

    await prisma.expense.update({
      where: { id: expenseId },
      data: { deletedAt: new Date() },
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to delete expense",
    };
  }

  revalidatePath("/expenses");
  revalidatePath("/cashbook");
  revalidatePath("/");
  return { success: true };
}
