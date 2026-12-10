"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ADJUSTMENT_REASONS } from "@/lib/constants";
import { getTodayYangonISO } from "@/lib/date";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required"),
  categoryId: z.string().trim().optional(),
  unit: z.string().trim().min(1, "Unit is required").default("pcs"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .optional(),
  defaultCostPrice: z.coerce
    .number()
    .int()
    .min(0, "Cost price cannot be negative"),
  defaultSellPrice: z.coerce
    .number()
    .int()
    .min(0, "Sell price cannot be negative"),
  minStock: z.coerce.number().int().min(0).default(2),
  openingStock: z.coerce.number().int().min(0).optional(),
});

export async function createProductAction(
  input: z.infer<typeof productSchema>,
) {
  const user = await requireUser();
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const existing = await prisma.product.findUnique({
    where: { userId_name: { userId: user.id, name: parsed.data.name } },
  });
  if (existing) {
    return { error: "A product with this name already exists" };
  }

  const entryDate = parsed.data.date || getTodayYangonISO();

  await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        userId: user.id,
        categoryId: parsed.data.categoryId || null,
        name: parsed.data.name,
        unit: parsed.data.unit || "pcs",
        defaultCostPrice: parsed.data.defaultCostPrice,
        defaultSellPrice: parsed.data.defaultSellPrice,
        minStock: parsed.data.minStock,
        createdAt: new Date(`${entryDate}T12:00:00+06:30`),
      },
    });

    if (parsed.data.openingStock && parsed.data.openingStock > 0) {
      await tx.stockAdjustment.create({
        data: {
          userId: user.id,
          productId: product.id,
          date: entryDate,
          quantity: parsed.data.openingStock,
          reason: "OPENING_STOCK",
          note: "Initial opening stock",
        },
      });
    }
  });

  revalidatePath("/products");
  revalidatePath("/sales");
  revalidatePath("/");
  return { success: true };
}

export async function updateProductAction(
  productId: string,
  input: Omit<z.infer<typeof productSchema>, "openingStock" | "date">,
) {
  const user = await requireUser();
  const parsed = productSchema
    .omit({ openingStock: true, date: true })
    .safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const product = await prisma.product.findFirst({
    where: { id: productId, userId: user.id },
  });
  if (!product) return { error: "Product not found" };

  const conflict = await prisma.product.findFirst({
    where: {
      userId: user.id,
      name: parsed.data.name,
      NOT: { id: productId },
    },
  });
  if (conflict) {
    return { error: "Another product already uses this name" };
  }

  await prisma.product.update({
    where: { id: productId },
    data: {
      name: parsed.data.name,
      categoryId: parsed.data.categoryId || null,
      unit: parsed.data.unit || "pcs",
      defaultCostPrice: parsed.data.defaultCostPrice,
      defaultSellPrice: parsed.data.defaultSellPrice,
      minStock: parsed.data.minStock,
    },
  });

  revalidatePath("/products");
  revalidatePath("/sales");
  revalidatePath("/");
  return { success: true };
}

export async function toggleArchiveProductAction(productId: string) {
  const user = await requireUser();
  const product = await prisma.product.findFirst({
    where: { id: productId, userId: user.id },
  });
  if (!product) return { error: "Product not found" };

  await prisma.product.update({
    where: { id: productId },
    data: { isArchived: !product.isArchived },
  });

  revalidatePath("/products");
  return { success: true };
}

const stockInSchema = z.object({
  supplierId: z.string().min(1, "Please select a supplier"),
  productId: z.string().min(1, "Please select a product"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitCost: z.coerce.number().int().min(0, "Unit cost cannot be negative"),
  note: z.string().trim().optional(),
  updateDefaultCost: z.boolean().optional(),
});

export async function createStockInAction(
  input: z.infer<typeof stockInSchema>,
) {
  const user = await requireUser();
  const parsed = stockInSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const [supplier, product] = await Promise.all([
    prisma.supplier.findFirst({
      where: { id: parsed.data.supplierId, userId: user.id },
    }),
    prisma.product.findFirst({
      where: { id: parsed.data.productId, userId: user.id },
    }),
  ]);

  if (!supplier) return { error: "Selected supplier was not found" };
  if (!product) return { error: "Selected product was not found" };

  const totalCost = parsed.data.quantity * parsed.data.unitCost;

  await prisma.$transaction(async (tx) => {
    await tx.stockIn.create({
      data: {
        userId: user.id,
        supplierId: supplier.id,
        productId: product.id,
        date: parsed.data.date,
        quantity: parsed.data.quantity,
        unitCost: parsed.data.unitCost,
        totalCost,
        note: parsed.data.note || null,
      },
    });

    if (parsed.data.updateDefaultCost) {
      await tx.product.update({
        where: { id: product.id },
        data: { defaultCostPrice: parsed.data.unitCost },
      });
    }
  });

  revalidatePath("/products");
  revalidatePath("/suppliers");
  revalidatePath(`/suppliers/${supplier.id}`);
  revalidatePath("/");
  return { success: true };
}

export async function deleteStockInAction(stockInId: string) {
  const user = await requireUser();
  const record = await prisma.stockIn.findFirst({
    where: { id: stockInId, userId: user.id, deletedAt: null },
  });
  if (!record) return { error: "Stock-in record not found" };

  await prisma.stockIn.update({
    where: { id: stockInId },
    data: { deletedAt: new Date() },
  });

  revalidatePath("/products");
  revalidatePath("/suppliers");
  revalidatePath(`/suppliers/${record.supplierId}`);
  return { success: true };
}

const adjustmentSchema = z.object({
  productId: z.string().min(1, "Please select a product"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  reason: z.enum([
    "OPENING_STOCK",
    "DAMAGED",
    "EXPIRED",
    "SELF_USE",
    "GIFT",
    "RETURN_IN",
    "RETURN_OUT",
  ]),
  note: z.string().trim().optional(),
});

export async function createStockAdjustmentAction(
  input: z.infer<typeof adjustmentSchema>,
) {
  const user = await requireUser();
  const parsed = adjustmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const product = await prisma.product.findFirst({
    where: { id: parsed.data.productId, userId: user.id },
  });
  if (!product) return { error: "Selected product was not found" };

  const meta = ADJUSTMENT_REASONS.find((r) => r.value === parsed.data.reason);
  const signedQuantity =
    (meta?.direction ?? -1) * Math.abs(parsed.data.quantity);

  await prisma.stockAdjustment.create({
    data: {
      userId: user.id,
      productId: product.id,
      date: parsed.data.date,
      quantity: signedQuantity,
      reason: parsed.data.reason,
      note: parsed.data.note || null,
    },
  });

  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}

export async function deleteStockAdjustmentAction(adjustmentId: string) {
  const user = await requireUser();
  const record = await prisma.stockAdjustment.findFirst({
    where: { id: adjustmentId, userId: user.id, deletedAt: null },
  });
  if (!record) return { error: "Adjustment record not found" };

  await prisma.stockAdjustment.update({
    where: { id: adjustmentId },
    data: { deletedAt: new Date() },
  });

  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}

export async function deleteProductAction(productId: string) {
  const user = await requireUser();
  const product = await prisma.product.findFirst({
    where: { id: productId, userId: user.id },
    include: {
      _count: {
        select: {
          orderItems: { where: { order: { deletedAt: null } } },
          stockIns: { where: { deletedAt: null } },
          adjustments: {
            where: {
              deletedAt: null,
              reason: { not: "OPENING_STOCK" },
            },
          },
        },
      },
    },
  });

  if (!product) {
    return { error: "Product not found" };
  }

  if (!product.isArchived) {
    return { error: "Archive this product first before deleting" };
  }

  const activeSales = product._count.orderItems;
  const activeStockIns = product._count.stockIns;
  const activeAdjustments = product._count.adjustments;

  if (activeSales > 0 || activeStockIns > 0 || activeAdjustments > 0) {
    const reasons: string[] = [];
    if (activeSales > 0) reasons.push(`Sales (${activeSales})`);
    if (activeStockIns > 0) reasons.push(`Stock-In (${activeStockIns})`);
    if (activeAdjustments > 0)
      reasons.push(`Stock Adjustment (${activeAdjustments})`);

    return {
      error: `ဖျက်၍မရသေးပါ — ${reasons.join(", ")} မှတ်တမ်းများ ရှိနေပါသည်။ Stock Movements သို့မဟုတ် Sales တွင် အရင် Void လုပ်ပါ။`,
    };
  }

  await prisma.product.delete({
    where: { id: productId },
  });

  revalidatePath("/products");
  revalidatePath("/sales");
  revalidatePath("/");
  return { success: true };
}
