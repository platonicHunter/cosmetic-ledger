"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getTodayYangonISO } from "@/lib/date";
import {
  seedDemoShopAccounts,
  purgeExistingDemoShops,
  deleteShopUsersSafely,
} from "@/lib/demo-shop-seed";

async function requireAdmin() {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN") {
    throw new Error("Admin access required");
  }
  return admin;
}

async function logAdminAction(
  admin: { id: string; name: string },
  action: string,
  targetName?: string | null,
  detail?: string | null,
) {
  await prisma.adminAuditLog.create({
    data: {
      adminId: admin.id,
      adminName: admin.name,
      action,
      targetName: targetName ?? null,
      detail: detail ?? null,
    },
  });
}

function addMonthsToISO(baseISO: string, months: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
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

export async function createUserAction(
  input: z.input<typeof createUserSchema>,
) {
  const admin = await requireAdmin();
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

  await logAdminAction(
    admin,
    "CREATE_SHOP",
    `${parsed.data.name} (@${normalizedUsername})`,
    `Monthly Fee: ${parsed.data.monthlyFee.toLocaleString()} Ks`,
  );

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function createDemoShopAction(): Promise<
  | { success: true; usernames: string[]; replacedCount: number }
  | { error: string }
> {
  try {
    const admin = await requireAdmin();
    const todayISO = getTodayYangonISO();

    const { shops, defaultPassword, replacedCount } =
      await seedDemoShopAccounts({
        todayISO,
        expiryISO: addMonthsToISO(todayISO, 1),
        count: 2,
      });

    const usernames = shops.map((s) => s.username);

    await logAdminAction(
      admin,
      "CREATE_DEMO",
      usernames.map((u) => `@${u}`).join(", "),
      replacedCount > 0
        ? `Replaced ${replacedCount} old demo(s) & created ${shops.length} demo shops (Pass: ${defaultPassword})`
        : `Generated ${shops.length} demo shops (Pass: ${defaultPassword})`,
    );

    revalidatePath("/admin/users");
    revalidatePath("/");
    return { success: true, usernames, replacedCount };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create demo shops",
    };
  }
}

export async function clearDemoShopsAction(): Promise<
  { success: true; deletedCount: number } | { error: string }
> {
  try {
    const admin = await requireAdmin();
    const { deletedCount, deletedUsernames } = await purgeExistingDemoShops();

    if (deletedCount === 0) {
      return { error: "No demo shop accounts found to clear" };
    }

    await logAdminAction(
      admin,
      "CLEAR_DEMO",
      deletedUsernames.map((u) => `@${u}`).join(", "),
      `Removed ${deletedCount} demo shop account(s)`,
    );

    revalidatePath("/admin/users");
    revalidatePath("/");
    return { success: true, deletedCount };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to clear demo shops",
    };
  }
}

export async function updateOwnProfileAction(input: {
  name: string;
  username: string;
  newPassword?: string;
  confirmNewPassword?: string;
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

  const trimmedPw = input.newPassword?.trim() ?? "";
  let passwordHash: string | undefined;

  if (trimmedPw.length > 0) {
    if (trimmedPw.length < 4) {
      return { error: "Password must be at least 4 characters" };
    }
    if (trimmedPw !== (input.confirmNewPassword?.trim() ?? "")) {
      return { error: "Passwords do not match" };
    }
    passwordHash = await bcrypt.hash(trimmedPw, 10);
  }

  await prisma.user.update({
    where: { id: admin.id },
    data: {
      name,
      username,
      ...(passwordHash ? { passwordHash } : {}),
    },
  });

  await logAdminAction(
    admin,
    "UPDATE_ADMIN",
    `@${username}`,
    passwordHash ? "Updated profile & password" : "Updated profile",
  );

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

  const nextState = !target.isActive;
  await prisma.user.update({
    where: { id: userId },
    data: { isActive: nextState },
  });

  await logAdminAction(
    admin,
    nextState ? "ENABLE_SHOP" : "DISABLE_SHOP",
    `${target.name} (@${target.username})`,
    nextState ? "Account enabled" : "Account suspended",
  );

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function resetUserPasswordAction(
  userId: string,
  newPassword: string,
  confirmNewPassword: string,
) {
  const admin = await requireAdmin();
  if (newPassword.trim().length < 4) {
    return { error: "Password must be at least 4 characters" };
  }
  if (newPassword.trim() !== confirmNewPassword.trim()) {
    return { error: "Passwords do not match" };
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, username: true },
  });
  if (!target) return { error: "User not found" };

  const passwordHash = await bcrypt.hash(newPassword.trim(), 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  await logAdminAction(
    admin,
    "RESET_PASSWORD",
    `${target.name} (@${target.username})`,
    "Password reset by admin",
  );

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
    subscriptionEndsAt?: string | null;
  },
): Promise<{ success: true } | { error: string }> {
  try {
    const admin = await requireAdmin();
    if (!userId) return { error: "User not found" };

    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!existing) return { error: "User not found" };

    const target = await prisma.user.update({
      where: { id: userId },
      data: {
        monthlyFee: Math.max(0, Math.round(input.monthlyFee)),
        paidAmount: Math.max(0, Math.round(input.paidAmount)),
        billingNote: input.billingNote?.trim() || null,
        subscriptionEndsAt: input.subscriptionEndsAt?.trim() || null,
      },
    });

    await logAdminAction(
      admin,
      "UPDATE_BILLING",
      `${target.name} (@${target.username})`,
      `Fee: ${target.monthlyFee.toLocaleString()} Ks, Exp: ${target.subscriptionEndsAt ?? "None"}`,
    );

    revalidatePath("/admin/users");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to update billing settings",
    };
  }
}

const recordSubscriptionPaymentSchema = z.object({
  userId: z.string().min(1),
  amount: z.coerce.number().int().min(1, "Amount must be greater than 0"),
  paymentMethod: z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]).default("KPAY"),
  monthsAdded: z.coerce.number().int().min(0).default(1),
  paidDate: z.string().min(10),
  note: z.string().trim().optional(),
});

export async function recordSubscriptionPaymentAction(
  input: z.input<typeof recordSubscriptionPaymentSchema>,
) {
  const admin = await requireAdmin();
  const parsed = recordSubscriptionPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const target = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: {
      id: true,
      name: true,
      username: true,
      paidAmount: true,
      subscriptionEndsAt: true,
    },
  });
  if (!target) return { error: "Shop account not found" };

  const baseDate =
    target.subscriptionEndsAt &&
    target.subscriptionEndsAt > parsed.data.paidDate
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
        isActive: true,
      },
    }),
  ]);

  await logAdminAction(
    admin,
    "RECORD_PAYMENT",
    `${target.name} (@${target.username})`,
    `+${parsed.data.amount.toLocaleString()} Ks via ${parsed.data.paymentMethod} (+${parsed.data.monthsAdded} mo)`,
  );

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function deleteSubscriptionPaymentAction(paymentId: string) {
  const admin = await requireAdmin();
  const payment = await prisma.subscriptionPayment.findUnique({
    where: { id: paymentId },
    include: {
      user: {
        select: { id: true, name: true, username: true, paidAmount: true },
      },
    },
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

  await logAdminAction(
    admin,
    "DELETE_PAYMENT",
    `${payment.user.name} (@${payment.user.username})`,
    `Removed receipt of ${payment.amount.toLocaleString()} Ks`,
  );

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
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
    },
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

  await deleteShopUsersSafely([userId]);

  await logAdminAction(
    admin,
    "DELETE_SHOP",
    `${target.name} (@${target.username})`,
    "Permanently deleted disabled account",
  );

  revalidatePath("/admin/users");
  revalidatePath("/");
  return { success: true };
}

export async function createCategoryAction(input: string | { name: string }) {
  const admin = await requireAdmin();
  const rawName = typeof input === "string" ? input : (input?.name ?? "");
  const name = rawName.trim();

  if (!name) {
    return { error: "Category name is required" };
  }

  const existing = await prisma.productCategory.findFirst({
    where: { userId: null, name: { equals: name, mode: "insensitive" } },
  });
  if (existing) {
    return { error: "Category already exists" };
  }

  await prisma.productCategory.create({
    data: { userId: null, name, isActive: true },
  });

  await logAdminAction(admin, "CREATE_CATEGORY", name, "Added global category");

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}

export async function toggleCategoryActiveAction(categoryId: string) {
  const admin = await requireAdmin();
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

  await logAdminAction(
    admin,
    "TOGGLE_CATEGORY",
    category.name,
    !category.isActive ? "Enabled category" : "Disabled category",
  );

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}

export async function deleteCategoryAction(categoryId: string) {
  try {
    const admin = await requireAdmin();
    const category = await prisma.productCategory.findUnique({
      where: { id: categoryId },
      include: {
        _count: { select: { products: true } },
      },
    });
    if (!category) {
      return { error: "Category not found" };
    }

    if (category.userId !== null) {
      return { error: "Only global categories can be deleted here" };
    }

    if (category._count.products > 0) {
      return {
        error: `ဤ Category ထဲတွင် ပစ္စည်း ${category._count.products} မျိုး ချိတ်ဆက်ထားသောကြောင့် ဖျက်၍မရပါ — Hide လုပ်ထားနိုင်ပါသည်`,
      };
    }

    await prisma.productCategory.delete({
      where: { id: categoryId },
    });

    await logAdminAction(
      admin,
      "DELETE_CATEGORY",
      category.name,
      "Deleted category",
    );

    revalidatePath("/admin/categories");
    revalidatePath("/products");
    revalidatePath("/pos");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code?: unknown }).code === "P2003"
    ) {
      return {
        error:
          "ဤ Category ထဲတွင် ပစ္စည်းများ ချိတ်ဆက်ထားသောကြောင့် ဖျက်၍မရပါ — Hide လုပ်ထားနိုင်ပါသည်",
      };
    }
    return {
      error: err instanceof Error ? err.message : "Failed to delete category",
    };
  }
}