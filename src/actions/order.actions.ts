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
  customerId: z.string().trim().optional(),
  customerName: z.string().trim().optional(),
  paidAmount: z.coerce.number().int().min(0).default(0),
  paymentMethod: z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]).optional(),
  discount: z.coerce.number().int().min(0).default(0),
  deliveryFee: z.coerce.number().int().min(0).default(0),
  note: z.string().trim().optional(),
  items: z.array(orderItemSchema).min(1, "Add at least one product item"),
});

export async function createSaleAction(
  input: z.input<typeof createSaleSchema>,
) {
  const user = await requireUser();
  const parsed = createSaleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const productIds = [...new Set(parsed.data.items.map((i) => i.productId))];
  const dbProducts = await prisma.product.findMany({
    where: { userId: user.id, id: { in: productIds } },
    select: { id: true, name: true, unit: true, defaultCostPrice: true },
  });

  if (dbProducts.length !== productIds.length) {
    return { error: "One or more selected products could not be found" };
  }

  const productMap = new Map(dbProducts.map((p) => [p.id, p]));

  const requestedMap = new Map<string, number>();
  for (const item of parsed.data.items) {
    requestedMap.set(
      item.productId,
      (requestedMap.get(item.productId) ?? 0) + item.quantity,
    );
  }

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
  const deliveryFee = Math.max(0, parsed.data.deliveryFee);
  const totalAmount = Math.max(0, subtotal - discount + deliveryFee);
  const paidAmount = Math.min(totalAmount, Math.max(0, parsed.data.paidAmount));
  const status: "PAID" | "PARTIAL" | "UNPAID" =
    paidAmount >= totalAmount ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";
  const resolvedMethod =
    paidAmount > 0 ? (parsed.data.paymentMethod ?? "CASH") : null;

  try {
    await prisma.$transaction(async (tx) => {
      const [stockInSums, adjustmentSums, soldSums] = await Promise.all([
        tx.stockIn.groupBy({
          by: ["productId"],
          where: {
            userId: user.id,
            productId: { in: productIds },
            deletedAt: null,
          },
          _sum: { quantity: true },
        }),
        tx.stockAdjustment.groupBy({
          by: ["productId"],
          where: {
            userId: user.id,
            productId: { in: productIds },
            deletedAt: null,
          },
          _sum: { quantity: true },
        }),
        tx.orderItem.groupBy({
          by: ["productId"],
          where: {
            productId: { in: productIds },
            order: { userId: user.id, deletedAt: null },
          },
          _sum: { quantity: true },
        }),
      ]);

      const inMap = new Map(
        stockInSums.map((s) => [s.productId, s._sum.quantity ?? 0]),
      );
      const adjMap = new Map(
        adjustmentSums.map((a) => [a.productId, a._sum.quantity ?? 0]),
      );
      const soldMap = new Map(
        soldSums.map((o) => [o.productId, o._sum.quantity ?? 0]),
      );

      for (const [pid, reqQty] of requestedMap.entries()) {
        const prod = productMap.get(pid)!;
        const available =
          (inMap.get(pid) ?? 0) +
          (adjMap.get(pid) ?? 0) -
          (soldMap.get(pid) ?? 0);
        const unitLabel = prod.unit || "pcs";

        if (available <= 0) {
          throw new Error(
            `"${prod.name}" တွင် လက်ကျန် Stock မရှိတော့ပါ (0 ${unitLabel})`,
          );
        }
        if (reqQty > available) {
          throw new Error(
            `"${prod.name}" လက်ကျန်မလုံလောက်ပါ (လက်ကျန်: ${available} ${unitLabel}၊ ရောင်းလိုသည်: ${reqQty} ${unitLabel})`,
          );
        }
      }

      let resolvedCustomerId = parsed.data.customerId || "";

      if (resolvedCustomerId) {
        const existing = await tx.customer.findFirst({
          where: { id: resolvedCustomerId, userId: user.id },
          select: { id: true },
        });
        if (!existing) {
          throw new Error("Selected customer not found");
        }
      } else {
        const buyerName =
          parsed.data.customerName?.trim() || "Walk-in Customer";
        const customer = await tx.customer.upsert({
          where: { userId_name: { userId: user.id, name: buyerName } },
          update: {},
          create: {
            userId: user.id,
            name: buyerName,
          },
        });
        resolvedCustomerId = customer.id;
      }

      const order = await tx.order.create({
        data: {
          userId: user.id,
          customerId: resolvedCustomerId,
          orderDate: parsed.data.orderDate,
          subtotal,
          discount,
          deliveryFee,
          totalAmount,
          paidAmount,
          status,
          paymentMethod: resolvedMethod,
          paidDate: paidAmount > 0 ? parsed.data.orderDate : null,
          note: parsed.data.note || null,
          items: {
            create: lineItems,
          },
        },
      });

      if (paidAmount > 0 && resolvedMethod) {
        await tx.customerPayment.create({
          data: {
            userId: user.id,
            customerId: resolvedCustomerId,
            orderId: order.id,
            date: parsed.data.orderDate,
            amount: paidAmount,
            paymentMethod: resolvedMethod,
            note:
              status === "PAID"
                ? "Paid in full on sale"
                : "Partial payment on sale",
          },
        });
      }
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to record sales order",
    };
  }

  revalidatePath("/sales");
  revalidatePath("/customers");
  revalidatePath("/products");
  revalidatePath("/cashbook");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}

export async function deleteSaleAction(orderId: string) {
  const user = await requireUser();
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: user.id, deletedAt: null },
  });
  if (!order) return { error: "Sales record not found" };

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: { deletedAt: now },
    });
    await tx.customerPayment.updateMany({
      where: { orderId, userId: user.id, deletedAt: null },
      data: { deletedAt: now },
    });
  });

  revalidatePath("/sales");
  revalidatePath("/customers");
  revalidatePath(`/customers/${order.customerId}`);
  revalidatePath("/products");
  revalidatePath("/cashbook");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}
