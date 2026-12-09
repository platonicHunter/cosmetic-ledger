"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

const orderItemSchema = z.object({
  productId: z.string().min(1, "Select a product"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitPrice: z.coerce.number().int().min(0, "Selling price cannot be negative"),
});

const createSaleSchema = z.object({
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  customerName: z.string().trim().optional(),
  paymentMethod: z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]),
  discount: z.coerce.number().int().min(0).default(0),
  note: z.string().trim().optional(),
  items: z.array(orderItemSchema).min(1, "Add at least one product item"),
});

export async function createSaleAction(input: z.infer<typeof createSaleSchema>) {
  const user = await requireUser();
  const parsed = createSaleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const productIds = [...new Set(parsed.data.items.map((i) => i.productId))];
  const dbProducts = await prisma.product.findMany({
    where: { userId: user.id, id: { in: productIds } },
    select: { id: true, name: true, defaultCostPrice: true },
  });

  if (dbProducts.length !== productIds.length) {
    return { error: "One or more selected products could not be found" };
  }

  const productMap = new Map(dbProducts.map((p) => [p.id, p]));

  const lineItems = parsed.data.items.map((item) => {
    const product = productMap.get(item.productId)!;
    const total = item.quantity * item.unitPrice;
    return {
      productId: product.id,
      quantity: item.quantity,
      unitCost: product.defaultCostPrice,
      unitPrice: item.unitPrice,
      total,
    };
  });

  const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);
  const discount = Math.min(subtotal, parsed.data.discount);
  const totalAmount = Math.max(0, subtotal - discount);

  const buyerName = parsed.data.customerName?.trim() || "Walk-in Customer";

  await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.upsert({
      where: { userId_name: { userId: user.id, name: buyerName } },
      update: {},
      create: {
        userId: user.id,
        name: buyerName,
      },
    });

    await tx.order.create({
      data: {
        userId: user.id,
        customerId: customer.id,
        orderDate: parsed.data.orderDate,
        subtotal,
        discount,
        deliveryFee: 0,
        totalAmount,
        paidAmount: totalAmount,
        status: "PAID",
        paymentMethod: parsed.data.paymentMethod,
        paidDate: parsed.data.orderDate,
        note: parsed.data.note || null,
        items: {
          create: lineItems,
        },
      },
    });
  });

  revalidatePath("/sales");
  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}

export async function deleteSaleAction(orderId: string) {
  const user = await requireUser();
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: user.id, deletedAt: null },
  });
  if (!order) return { error: "Sales record not found" };

  await prisma.order.update({
    where: { id: orderId },
    data: { deletedAt: new Date() },
  });

  revalidatePath("/sales");
  revalidatePath("/products");
  revalidatePath("/");
  return { success: true };
}