"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

const shopProfileSchema = z.object({
  name: z.string().trim().min(1, "Shop / Display name is required"),
  shopPhone: z.string().trim().optional(),
  shopAddress: z.string().trim().optional(),
  receiptFooter: z.string().trim().optional(),
});

export async function updateShopProfileAction(
  input: z.input<typeof shopProfileSchema>,
) {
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
  revalidatePath("/");
  return { success: true };
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(4, "New password must be at least 4 characters"),
  confirmNewPassword: z.string().min(4),
});

export async function changeOwnPasswordAction(
  input: z.input<typeof changePasswordSchema>,
) {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  if (parsed.data.newPassword !== parsed.data.confirmNewPassword) {
    return { error: "New passwords do not match" };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!dbUser) return { error: "User account not found" };

  const valid = await bcrypt.compare(
    parsed.data.currentPassword,
    dbUser.passwordHash,
  );
  if (!valid) {
    return { error: "Current password is incorrect" };
  }

  const newHash = await bcrypt.hash(parsed.data.newPassword.trim(), 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: newHash },
  });

  return { success: true };
}
