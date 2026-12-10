"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function requireAdmin() {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    throw new Error("Admin access required");
  }
  return admin;
}

const createUserSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required"),
    username: z
      .string()
      .trim()
      .min(2, "Username must be at least 2 characters"),
    password: z
      .string()
      .trim()
      .min(4, "Password must be at least 4 characters"),
    confirmPassword: z.string().trim().min(4, "Please confirm the password"),
    monthlyFee: z.coerce.number().int().min(0).default(0),
    paidAmount: z.coerce.number().int().min(0).default(0),
    billingNote: z.string().trim().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export async function createUserAction(
  input: z.infer<typeof createUserSchema>,
) {
  await requireAdmin();
  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  if (parsed.data.password !== parsed.data.confirmPassword) {
    return { error: "Passwords do not match" };
  }

  const normalizedUsername = parsed.data.username.toLowerCase();
  const exists = await prisma.user.findUnique({
    where: { username: normalizedUsername },
  });
  if (exists) {
    return { error: "Username is already taken" };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  await prisma.user.create({
    data: {
      name: parsed.data.name,
      username: normalizedUsername,
      passwordHash,
      role: "USER",
      isActive: true,
      monthlyFee: parsed.data.monthlyFee,
      paidAmount: parsed.data.paidAmount,
      billingNote: parsed.data.billingNote || null,
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function updateUserBillingAction(
  userId: string,
  input: {
    monthlyFee: number;
    paidAmount: number;
    billingNote?: string;
  },
) {
  await requireAdmin();
  const monthlyFee = Math.max(0, Math.round(Number(input.monthlyFee) || 0));
  const paidAmount = Math.max(0, Math.round(Number(input.paidAmount) || 0));

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { error: "User not found" };

  await prisma.user.update({
    where: { id: userId },
    data: {
      monthlyFee,
      paidAmount,
      billingNote: input.billingNote?.trim() || null,
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function updateOwnProfileAction(input: {
  name: string;
  username: string;
}) {
  const admin = await requireAdmin();
  const name = input.name.trim();
  const username = input.username.trim().toLowerCase();
  if (!name || username.length < 2) {
    return { error: "Name and valid username are required" };
  }

  const conflict = await prisma.user.findFirst({
    where: { username, NOT: { id: admin.id } },
  });
  if (conflict) {
    return { error: "Username already in use" };
  }

  await prisma.user.update({
    where: { id: admin.id },
    data: { name, username },
  });

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function toggleUserActiveAction(userId: string) {
  const admin = await requireAdmin();
  if (userId === admin.id) {
    return { error: "Cannot disable your own admin account" };
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { error: "User not found" };

  await prisma.user.update({
    where: { id: userId },
    data: { isActive: !target.isActive },
  });

  revalidatePath("/admin/users");
  return { success: true };
}

export async function resetUserPasswordAction(
  userId: string,
  newPassword: string,
  confirmPassword: string,
) {
  await requireAdmin();
  if (newPassword.trim().length < 4) {
    return { error: "Password must be at least 4 characters" };
  }
  if (newPassword.trim() !== confirmNewPassword.trim()) {
    return { error: "Passwords do not match" };
  }

  const passwordHash = await bcrypt.hash(newPassword.trim(), 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  revalidatePath("/admin/users");
  return { success: true };
}

export async function updateUserBillingAction(
  userId: string,
  input: { monthlyFee: number; paidAmount: number; billingNote?: string }
) {
  await requireAdmin();
  await prisma.user.update({
    where: { id: userId },
    data: {
      monthlyFee: Math.max(0, Math.round(input.monthlyFee)),
      paidAmount: Math.max(0, Math.round(input.paidAmount)),
      billingNote: input.billingNote?.trim() || null,
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function toggleCategoryActiveAction(categoryId: string) {
  await requireAdmin();
  const cat = await prisma.productCategory.findUnique({
    where: { id: categoryId },
  });
  if (!cat) return { error: "Category not found" };

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, role: true, isActive: true },
  });

  if (!target) {
    return { error: "User account not found" };
  }

export async function deleteCategoryAction(categoryId: string) {
  await requireAdmin();
  const cat = await prisma.productCategory.findUnique({
    where: { id: categoryId },
  });
  if (!cat) return { error: "Category not found" };

  if (target.isActive) {
    return { error: "Disable this account first before deleting" };
  }

  const normalized = confirmUsername.trim().replace(/^@/, "");
  if (normalized !== target.username) {
    return { error: `Please type "${target.username}" to confirm deletion` };
  }

  await prisma.user.delete({
    where: { id: userId },
  });

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function deleteUserAction(
  userId: string,
  confirmUsername: string,
) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    return { error: "Admin access required" };
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, role: true, isActive: true },
  });

  if (!target) {
    return { error: "User account not found" };
  }

  if (target.role === "ADMIN" || target.id === admin.id) {
    return { error: "Admin accounts cannot be deleted" };
  }

  if (target.isActive) {
    return { error: "Disable this account first before deleting" };
  }

  const normalized = confirmUsername.trim().replace(/^@/, "");
  if (normalized !== target.username) {
    return { error: `Please type "${target.username}" to confirm deletion` };
  }

  await prisma.user.delete({
    where: { id: userId },
  });

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}
