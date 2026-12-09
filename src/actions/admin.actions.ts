"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    throw new Error("Admin privileges required");
  }
  return user;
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

  const username = parsed.data.username.toLowerCase();
  const exists = await prisma.user.findUnique({ where: { username } });
  if (exists) {
    return { error: "Username already exists" };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  await prisma.user.create({
    data: {
      name: parsed.data.name,
      username,
      passwordHash,
      role: "USER",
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
    return { error: "Please enter a valid name and username" };
  }

  const conflict = await prisma.user.findFirst({
    where: { username, NOT: { id: admin.id } },
  });
  if (conflict) {
    return { error: "Username is already taken by another account" };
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
  if (admin.id === userId) {
    return { error: "You cannot disable your own account" };
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { error: "User not found" };

  await prisma.user.update({
    where: { id: userId },
    data: { isActive: !target.isActive },
  });

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function resetUserPasswordAction(
  userId: string,
  newPassword: string,
  confirmPassword: string,
) {
  await requireAdmin();
  const cleanPw = newPassword.trim();
  const cleanConfirm = confirmPassword.trim();

  if (cleanPw.length < 4) {
    return { error: "Password must be at least 4 characters" };
  }
  if (cleanPw !== cleanConfirm) {
    return { error: "Passwords do not match" };
  }

  const passwordHash = await bcrypt.hash(cleanPw, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  revalidatePath("/admin/users");
  return { success: true };
}

export async function createCategoryAction(name: string) {
  await requireAdmin();
  const cleanName = name.trim();
  if (!cleanName) return { error: "Category name is required" };

  const exists = await prisma.productCategory.findFirst({
    where: { name: { equals: cleanName, mode: "insensitive" } },
  });
  if (exists) return { error: "Category already exists" };

  await prisma.productCategory.create({
    data: { name: cleanName },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  return { success: true };
}

export async function toggleCategoryActiveAction(categoryId: string) {
  await requireAdmin();
  const cat = await prisma.productCategory.findUnique({
    where: { id: categoryId },
  });
  if (!cat) return { error: "Category not found" };

  await prisma.productCategory.update({
    where: { id: categoryId },
    data: { isActive: !cat.isActive },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  return { success: true };
}

export async function deleteCategoryAction(categoryId: string) {
  await requireAdmin();
  const cat = await prisma.productCategory.findUnique({
    where: { id: categoryId },
  });
  if (!cat) return { error: "Category not found" };

  await prisma.productCategory.delete({ where: { id: categoryId } });

  revalidatePath("/admin/categories");
  revalidatePath("/products");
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
