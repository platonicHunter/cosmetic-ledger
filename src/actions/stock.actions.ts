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

const createProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required"),
  categoryId: z.string().trim().optional(),
  unit: z.string().trim().min(1).default("pcs"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  defaultCostPrice: z.coerce.number().int().min(0),
  defaultSellPrice: z.coerce.number().int().min(0),
  minStock: z.coerce.number().int().min(0).default(2),
  openingStock: z.coerce.number().int().min(0).default(0),
});

export async function createProductAction(
  input: z.input<typeof createProductSchema>,
) {
  const user = await requireUser();
  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    if (parsed.data.openingStock > 0) {
      await assertDateUnlocked(user.id, parsed.data.date);
    }

    await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          userId: user.id,
          name: parsed.data.name,
          categoryId: parsed.data.categoryId || null,
          unit: parsed.data.unit,
          defaultCostPrice: parsed.data.defaultCostPrice,
          defaultSellPrice: parsed.data.defaultSellPrice,
          minStock: parsed.data.minStock,
        },
      });

      if (parsed.data.openingStock > 0) {
        await tx.stockAdjustment.create({
          data: {
            userId: user.id,
            productId: product.id,
            date: parsed.data.date,
            quantity: parsed.data.openingStock,
            reason: "OPENING_STOCK",
            note: "Initial opening stock",
          },
        });
      }
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create product",
    };
  }

  revalidatePath("/products");
  revalidatePath("/sales");
  revalidatePath("/");
  return { success: true };
}

const updateProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required"),
  categoryId: z.string().trim().optional(),
  unit: z.string().trim().min(1).default("pcs"),
  defaultCostPrice: z.coerce.number().int().min(0),
  defaultSellPrice: z.coerce.number().int().min(0),
  minStock: z.coerce.number().int().min(0).default(2),
});

export async function updateProductAction(
  productId: string,
  input: z.input<typeof updateProductSchema>,
) {
  const user = await requireUser();
  const parsed = updateProductSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const existing = await prisma.product.findFirst({
    where: { id: productId, userId: user.id },
  });
  if (!existing) return { error: "Product not found" };

  await prisma.product.update({
    where: { id: productId },
    data: {
      name: parsed.data.name,
      categoryId: parsed.data.categoryId || null,
      unit: parsed.data.unit,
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
  const existing = await prisma.product.findFirst({
    where: { id: productId, userId: user.id },
  });
  if (!existing) return { error: "Product not found" };

  await prisma.product.update({
    where: { id: productId },
    data: { isArchived: !existing.isArchived },
  });

  revalidatePath("/products");
  revalidatePath("/sales");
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
            where: { deletedAt: null, reason: { not: "OPENING_STOCK" } },
          },
        },
      },
    },
  });

  if (!product) return { error: "Product not found" };
  const linked =
    product._count.orderItems +
    product._count.stockIns +
    product._count.adjustments;
  if (linked > 0) {
    return {
      error:
        "အရောင်း/အဝယ် မှတ်တမ်းရှိပြီးသား ပစ္စည်းကို ဖျက်၍မရပါ — Archive လုပ်ထားနိုင်ပါသည်",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.stockAdjustment.deleteMany({
      where: { productId, userId: user.id },
    });
    await tx.product.delete({ where: { id: productId } });
  });

  revalidatePath("/products");
  revalidatePath("/sales");
  return { success: true };
}

const stockInSchema = z.object({
  supplierId: z.string().min(1, "Select a supplier"),
  productId: z.string().min(1, "Select a product"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitCost: z.coerce.number().int().min(0, "Unit cost cannot be negative"),
  note: z.string().trim().optional(),
  costMode: z.enum(["WAC", "LATEST", "KEEP"]).default("WAC"),
});

export async function createStockInAction(
  input: z.input<typeof stockInSchema>,
) {
  const user = await requireUser();
  const parsed = stockInSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await assertDateUnlocked(user.id, parsed.data.date);

    await prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: parsed.data.productId, userId: user.id },
      });
      if (!product) throw new Error("Product not found");

      const [inSum, adjSum, soldSum] = await Promise.all([
        tx.stockIn.aggregate({
          where: {
            userId: user.id,
            productId: product.id,
            deletedAt: null,
          },
          _sum: { quantity: true },
        }),
        tx.stockAdjustment.aggregate({
          where: {
            userId: user.id,
            productId: product.id,
            deletedAt: null,
          },
          _sum: { quantity: true },
        }),
        tx.orderItem.aggregate({
          where: {
            productId: product.id,
            order: { userId: user.id, deletedAt: null },
          },
          _sum: { quantity: true },
        }),
      ]);

      const currentStock = Math.max(
        0,
        (inSum._sum.quantity ?? 0) +
          (adjSum._sum.quantity ?? 0) -
          (soldSum._sum.quantity ?? 0),
      );

      const newQty = parsed.data.quantity;
      const newUnitCost = parsed.data.unitCost;
      const totalCost = newQty * newUnitCost;

      await tx.stockIn.create({
        data: {
          userId: user.id,
          supplierId: parsed.data.supplierId,
          productId: product.id,
          date: parsed.data.date,
          quantity: newQty,
          unitCost: newUnitCost,
          totalCost,
          note: parsed.data.note || null,
        },
      });

      if (parsed.data.costMode === "WAC") {
        const totalUnits = currentStock + newQty;
        const wacCost =
          totalUnits > 0
            ? Math.round(
                (currentStock * product.defaultCostPrice +
                  newQty * newUnitCost) /
                  totalUnits,
              )
            : newUnitCost;

        await tx.product.update({
          where: { id: product.id },
          data: { defaultCostPrice: wacCost },
        });
      } else if (parsed.data.costMode === "LATEST") {
        await tx.product.update({
          where: { id: product.id },
          data: { defaultCostPrice: newUnitCost },
        });
      }
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to record stock-in",
    };
  }

  revalidatePath("/products");
  revalidatePath("/suppliers");
  revalidatePath("/sales");
  revalidatePath("/");
  return { success: true };
}

export async function deleteStockInAction(stockInId: string) {
  const user = await requireUser();
  const record = await prisma.stockIn.findFirst({
    where: { id: stockInId, userId: user.id, deletedAt: null },
  });
  if (!record) return { error: "Stock-in record not found" };

  try {
    await assertDateUnlocked(user.id, record.date);
    await prisma.stockIn.update({
      where: { id: stockInId },
      data: { deletedAt: new Date() },
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to void stock-in",
    };
  }

  revalidatePath("/products");
  revalidatePath("/suppliers");
  revalidatePath("/sales");
  revalidatePath("/");
  return { success: true };
}

const adjustmentSchema = z.object({
  productId: z.string().min(1, "Select a product"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0, "Quantity cannot be 0"),
  reason: z.enum(["DAMAGED", "EXPIRED", "INTERNAL_USE", "CORRECTION"]),
  note: z.string().trim().optional(),
});

export async function createStockAdjustmentAction(
  input: z.input<typeof adjustmentSchema>,
) {
  const user = await requireUser();
  const parsed = adjustmentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await assertDateUnlocked(user.id, parsed.data.date);

    const signedQty =
      parsed.data.reason === "DAMAGED" ||
      parsed.data.reason === "EXPIRED" ||
      parsed.data.reason === "INTERNAL_USE"
        ? -Math.abs(parsed.data.quantity)
        : parsed.data.quantity;

    await prisma.stockAdjustment.create({
      data: {
        userId: user.id,
        productId: parsed.data.productId,
        date: parsed.data.date,
        quantity: signedQty,
        reason: parsed.data.reason,
        note: parsed.data.note || null,
      },
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to save adjustment",
    };
  }

  revalidatePath("/products");
  revalidatePath("/sales");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}

export async function deleteStockAdjustmentAction(adjustmentId: string) {
  const user = await requireUser();
  const record = await prisma.stockAdjustment.findFirst({
    where: { id: adjustmentId, userId: user.id, deletedAt: null },
  });
  if (!record) return { error: "Adjustment record not found" };

  try {
    await assertDateUnlocked(user.id, record.date);
    await prisma.stockAdjustment.update({
      where: { id: adjustmentId },
      data: { deletedAt: new Date() },
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to void adjustment",
    };
  }

  revalidatePath("/products");
  revalidatePath("/sales");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}
