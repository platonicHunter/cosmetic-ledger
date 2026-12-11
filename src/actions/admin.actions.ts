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

const createUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  username: z.string().trim().min(2, "Username must be at least 2 characters"),
  password: z.string().min(4, "Password must be at least 4 characters"),
  confirmPassword: z.string().min(4),
  monthlyFee: z.coerce.number().int().min(0).default(0),
  paidAmount: z.coerce.number().int().min(0).default(0),
  billingNote: z.string().trim().optional(),
  subscriptionEndsAt: z.string().trim().optional(),
});

const recordSubscriptionPaymentSchema = z.object({
  userId: z.string().min(1),
  amount: z.coerce.number().int().min(1, "Amount must be greater than 0"),
  paymentMethod: z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]).default("KPAY"),
  monthsAdded: z.coerce.number().int().min(0).default(1),
  paidDate: z.string().min(10),
  note: z.string().trim().optional(),
});

export async function createUserAction(
  input: z.input<typeof createUserSchema>,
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
      subscriptionEndsAt: parsed.data.subscriptionEndsAt || null,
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
  confirmNewPassword: string,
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
  input: {
    monthlyFee: number;
    paidAmount: number;
    billingNote?: string;
    subscriptionEndsAt?: string | null;
  },
) {
  await requireAdmin();
  if (!userId) return { error: "User not found" };

  await prisma.user.update({
    where: { id: userId },
    data: {
      monthlyFee: Math.max(0, Math.round(input.monthlyFee)),
      paidAmount: Math.max(0, Math.round(input.paidAmount)),
      billingNote: input.billingNote?.trim() || null,
      subscriptionEndsAt: input.subscriptionEndsAt?.trim() || null,
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function deleteUserAction(
  userId: string,
  confirmUsername: string,
) {
  const admin = await requireAdmin();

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

export async function createCategoryAction(input: string | { name: string }) {
  await requireAdmin();
  const rawName = typeof input === "string" ? input : (input?.name ?? "");
  const name = rawName.trim();

  if (!name) {
    return { error: "Category name is required" };
  }

  const existing = await prisma.productCategory.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  if (existing) {
    return { error: "Category already exists" };
  }

  await prisma.productCategory.create({
    data: { name, isActive: true },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}

export async function toggleCategoryActiveAction(categoryId: string) {
  await requireAdmin();
  const category = await prisma.productCategory.findUnique({
    where: { id: categoryId },
  });
  if (!category) {
    return { error: "Category not found" };
  }

  await prisma.productCategory.update({
    where: { id: categoryId },
    data: { isActive: !category.isActive },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}

export async function deleteCategoryAction(categoryId: string) {
  await requireAdmin();
  const category = await prisma.productCategory.findUnique({
    where: { id: categoryId },
  });
  if (!category) {
    return { error: "Category not found" };
  }

  await prisma.productCategory.delete({
    where: { id: categoryId },
  });

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}

function addMonthsToISO(baseISO: string, months: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export async function recordSubscriptionPaymentAction(
  input: z.input<typeof recordSubscriptionPaymentSchema>,
) {
  await requireAdmin();
  const parsed = recordSubscriptionPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const target = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: { id: true, paidAmount: true, subscriptionEndsAt: true },
  });
  if (!target) return { error: "Shop account not found" };

  // လက်ရှိ သက်တမ်းမကုန်သေးရင် ကုန်မယ့်ရက်ကနေ ဆက်တိုးမယ်၊ ကုန်ပြီးသားဆို ဒီနေ့ကနေ စတိုးမယ်
  const baseDate =
    target.subscriptionEndsAt && target.subscriptionEndsAt > parsed.data.paidDate
      ? target.subscriptionEndsAt
      : parsed.data.paidDate;

  const nextExpiry =
    parsed.data.monthsAdded > 0
      ? addMonthsToISO(baseDate, parsed.data.monthsAdded)
      : target.subscriptionEndsAt;

  await prisma.$transaction([
    prisma.subscriptionPayment.create({
      data: {
        userId: target.id,
        amount: parsed.data.amount,
        paymentMethod: parsed.data.paymentMethod,
        monthsAdded: parsed.data.monthsAdded,
        paidDate: parsed.data.paidDate,
        note: parsed.data.note || null,
      },
    }),
    prisma.user.update({
      where: { id: target.id },
      data: {
        paidAmount: target.paidAmount + parsed.data.amount,
        subscriptionEndsAt: nextExpiry,
        isActive: true, // ငွေသွင်းလိုက်တာနဲ့ Auto-Unlock ပြန်ဖွင့်ပေးမည်
      },
    }),
  ]);

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function deleteSubscriptionPaymentAction(paymentId: string) {
  await requireAdmin();
  const payment = await prisma.subscriptionPayment.findUnique({
    where: { id: paymentId },
    include: { user: { select: { id: true, paidAmount: true } } },
  });
  if (!payment) return { error: "Payment record not found" };

  await prisma.$transaction([
    prisma.subscriptionPayment.delete({ where: { id: paymentId } }),
    prisma.user.update({
      where: { id: payment.userId },
      data: {
        paidAmount: Math.max(0, payment.user.paidAmount - payment.amount),
      },
    }),
  ]);

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}