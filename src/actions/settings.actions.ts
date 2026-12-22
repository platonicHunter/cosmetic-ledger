"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

const shopProfileSchema = z.object({
  name: z.string().trim().min(1, "Shop name is required"),
  shopPhone: z.string().trim().optional(),
  shopAddress: z.string().trim().optional(),
  receiptFooter: z.string().trim().optional(),
});

export async function updateShopProfileAction(
  input: z.input<typeof shopProfileSchema>,
) {
  try {
    const user = await requireUser();
    const parsed = shopProfileSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0].message };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        name: parsed.data.name,
        shopPhone: parsed.data.shopPhone || null,
        shopAddress: parsed.data.shopAddress || null,
        receiptFooter: parsed.data.receiptFooter || null,
      },
    });

    revalidatePath("/settings");
    revalidatePath("/sales");
    revalidatePath("/pos");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to update shop profile",
    };
  }
}

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(4, "New password must be at least 4 characters"),
    confirmNewPassword: z.string().min(4),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "New passwords do not match",
    path: ["confirmNewPassword"],
  });

export async function changeOwnPasswordAction(
  input: z.input<typeof changePasswordSchema>,
) {
  try {
    const user = await requireUser();
    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0].message };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true },
    });

    if (!dbUser) {
      return { error: "User account not found" };
    }

    const isMatch = await bcrypt.compare(
      parsed.data.currentPassword,
      dbUser.passwordHash,
    );
    if (!isMatch) {
      return { error: "Current password is incorrect" };
    }

    const nextHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextHash },
    });

    revalidatePath("/settings");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to change password",
    };
  }
}

export async function updateAccountingLockAction(lockDate: string | null) {
  try {
    const user = await requireUser();

    if (lockDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(lockDate)) {
      return { error: "Invalid lock date format" };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { accountingLockDate: lockDate },
    });

    revalidatePath("/settings");
    revalidatePath("/pos");
    revalidatePath("/sales");
    revalidatePath("/customers");
    revalidatePath("/products");
    revalidatePath("/suppliers");
    revalidatePath("/expenses");
    revalidatePath("/cashbook");
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to update accounting lock date",
    };
  }
}