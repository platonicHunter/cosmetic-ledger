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

const supplierSchema = z.object({
  name: z.string().trim().min(1, "Supplier name is required"),
  phone: z.string().trim().optional(),
  openingBalance: z.coerce.number().int().min(0).default(0),
  note: z.string().trim().optional(),
});

export async function createSupplierAction(
  input: z.infer<typeof supplierSchema>,
) {
  const user = await requireUser();
  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const exists = await prisma.supplier.findUnique({
    where: { userId_name: { userId: user.id, name: parsed.data.name } },
  });
  if (exists) {
    return { error: "A supplier with this name already exists" };
  }

  const supplier = await prisma.supplier.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      openingBalance: parsed.data.openingBalance,
      note: parsed.data.note || null,
    },
  });

  revalidatePath("/suppliers");
  revalidatePath("/products");
  return { success: true, supplierId: supplier.id };
}

export async function updateSupplierAction(
  supplierId: string,
  input: z.infer<typeof supplierSchema>,
) {
  const user = await requireUser();
  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, userId: user.id },
  });
  if (!supplier) return { error: "Supplier not found" };

  const conflict = await prisma.supplier.findFirst({
    where: {
      userId: user.id,
      name: parsed.data.name,
      NOT: { id: supplierId },
    },
  });
  if (conflict) {
    return { error: "Another supplier already uses this name" };
  }

  await prisma.supplier.update({
    where: { id: supplierId },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      openingBalance: parsed.data.openingBalance,
      note: parsed.data.note || null,
    },
  });

  revalidatePath("/suppliers");
  revalidatePath(`/suppliers/${supplierId}`);
  return { success: true };
}

export async function toggleArchiveSupplierAction(supplierId: string) {
  const user = await requireUser();
  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, userId: user.id },
  });
  if (!supplier) return { error: "Supplier not found" };

  await prisma.supplier.update({
    where: { id: supplierId },
    data: { isArchived: !supplier.isArchived },
  });

  revalidatePath("/suppliers");
  return { success: true };
}

const supplierPaymentSchema = z.object({
  supplierId: z.string().min(1, "Please select a supplier"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  amount: z.coerce.number().int().min(1, "Payment amount must be at least 1"),
  paymentMethod: z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]),
  note: z.string().trim().optional(),
});

export async function createSupplierPaymentAction(
  input: z.infer<typeof supplierPaymentSchema>,
) {
  const user = await requireUser();
  const parsed = supplierPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supplier = await prisma.supplier.findFirst({
    where: { id: parsed.data.supplierId, userId: user.id },
  });
  if (!supplier) return { error: "Supplier not found" };

  try {
    await assertDateUnlocked(user.id, parsed.data.date);

    await prisma.supplierPayment.create({
      data: {
        userId: user.id,
        supplierId: supplier.id,
        date: parsed.data.date,
        amount: parsed.data.amount,
        paymentMethod: parsed.data.paymentMethod,
        note: parsed.data.note || null,
      },
    });
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to record supplier payment",
    };
  }

  revalidatePath("/suppliers");
  revalidatePath(`/suppliers/${supplier.id}`);
  revalidatePath("/cashbook");
  revalidatePath("/");
  return { success: true };
}

export async function deleteSupplierPaymentAction(paymentId: string) {
  const user = await requireUser();
  const payment = await prisma.supplierPayment.findFirst({
    where: { id: paymentId, userId: user.id, deletedAt: null },
  });
  if (!payment) return { error: "Payment record not found" };

  try {
    await assertDateUnlocked(user.id, payment.date);

    await prisma.supplierPayment.update({
      where: { id: paymentId },
      data: { deletedAt: new Date() },
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to void supplier payment",
    };
  }

  revalidatePath("/suppliers");
  revalidatePath(`/suppliers/${payment.supplierId}`);
  revalidatePath("/cashbook");
  revalidatePath("/");
  return { success: true };
}
