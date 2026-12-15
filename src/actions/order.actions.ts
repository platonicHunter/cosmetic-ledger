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

function buildLineFingerprint(
  items: { productId: string; quantity: number; unitPrice: number }[],
): string {
  return [...items]
    .sort((a, b) =>
      `${a.productId}:${a.unitPrice}:${a.quantity}`.localeCompare(
        `${b.productId}:${b.unitPrice}:${b.quantity}`,
      ),
    )
    .map((i) => `${i.productId}@${i.quantity}x${i.unitPrice}`)
    .join("|");
}

export async function createSaleAction(
  input: z.input<typeof createSaleSchema>,
) {
  const user = await requireUser();
  const parsed = createSaleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  let duplicatePrevented = false;

  try {
    await assertDateUnlocked(user.id, parsed.data.orderDate);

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
    const paidAmount = Math.min(
      totalAmount,
      Math.max(0, parsed.data.paidAmount),
    );
    const status: "PAID" | "PARTIAL" | "UNPAID" =
      paidAmount >= totalAmount
        ? "PAID"
        : paidAmount > 0
          ? "PARTIAL"
          : "UNPAID";
    const resolvedMethod =
      paidAmount > 0 ? (parsed.data.paymentMethod ?? "CASH") : null;

    const incomingFingerprint = buildLineFingerprint(lineItems);

    await prisma.$transaction(async (tx) => {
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

      // Duplicate Order Guard: prevent double-submit within 10 seconds on slow connections
      const recentCandidates = await tx.order.findMany({
        where: {
          userId: user.id,
          customerId: resolvedCustomerId,
          orderDate: parsed.data.orderDate,
          subtotal,
          discount,
          deliveryFee,
          totalAmount,
          paidAmount,
          deletedAt: null,
          createdAt: { gte: new Date(Date.now() - 10_000) },
        },
        select: {
          id: true,
          items: {
            select: { productId: true, quantity: true, unitPrice: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      });

      const alreadyRecorded = recentCandidates.some(
        (cand) => buildLineFingerprint(cand.items) === incomingFingerprint,
      );

      if (alreadyRecorded) {
        duplicatePrevented = true;
        return;
      }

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

  if (!duplicatePrevented) {
    revalidatePath("/sales");
    revalidatePath("/customers");
    revalidatePath("/products");
    revalidatePath("/cashbook");
    revalidatePath("/reports");
    revalidatePath("/");
  }

  return { success: true };
}

export async function deleteSaleAction(orderId: string) {
  const user = await requireUser();
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: user.id, deletedAt: null },
  });
  if (!order) return { error: "Sales record not found" };

  try {
    await assertDateUnlocked(user.id, order.orderDate);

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
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to void sale",
    };
  }

  revalidatePath("/sales");
  revalidatePath("/customers");
  revalidatePath(`/customers/${order.customerId}`);
  revalidatePath("/products");
  revalidatePath("/cashbook");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}

const salesReturnItemSchema = z.object({
  orderItemId: z.string().min(1),
  quantity: z.coerce.number().int().min(1),
});

const createSalesReturnSchema = z.object({
  orderId: z.string().min(1),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  refundMethod: z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]).default("CASH"),
  note: z.string().trim().optional(),
  items: z
    .array(salesReturnItemSchema)
    .min(1, "Select at least one item to return"),
});

export async function createSalesReturnAction(
  input: z.input<typeof createSalesReturnSchema>,
) {
  const user = await requireUser();
  const parsed = createSalesReturnSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  try {
    await assertDateUnlocked(user.id, parsed.data.returnDate);

    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: parsed.data.orderId, userId: user.id, deletedAt: null },
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true, unit: true } },
            },
          },
        },
      });

      if (!order) throw new Error("Sales order not found");

      const itemMap = new Map(order.items.map((it) => [it.id, it]));
      let returnTotal = 0;

      const returnLines: {
        orderItemId: string;
        productId: string;
        quantity: number;
        unitCost: number;
        unitPrice: number;
        total: number;
      }[] = [];

      for (const reqItem of parsed.data.items) {
        const dbItem = itemMap.get(reqItem.orderItemId);
        if (!dbItem) throw new Error("Order item not found");

        const remainingReturnable = dbItem.quantity - dbItem.returnedQty;
        if (reqItem.quantity > remainingReturnable) {
          throw new Error(
            `"${dbItem.product.name}" ပြန်အမ်းနိုင်သည့် အရေအတွက်ထက် ကျော်လွန်နေပါသည် (ပြန်အမ်းနိုင်သည်: ${remainingReturnable})`,
          );
        }

        const lineTotal = reqItem.quantity * dbItem.unitPrice;
        returnTotal += lineTotal;

        returnLines.push({
          orderItemId: dbItem.id,
          productId: dbItem.productId,
          quantity: reqItem.quantity,
          unitCost: dbItem.unitCost,
          unitPrice: dbItem.unitPrice,
          total: lineTotal,
        });
      }

      const unpaidBefore = Math.max(0, order.totalAmount - order.paidAmount);
      const creditReduced = Math.min(unpaidBefore, returnTotal);
      const cashRefundAmount = Math.max(0, returnTotal - creditReduced);

      const newSubtotal = Math.max(0, order.subtotal - returnTotal);
      const newTotalAmount = Math.max(0, order.totalAmount - returnTotal);
      const newPaidAmount = Math.max(0, order.paidAmount - cashRefundAmount);

      const newStatus: "PAID" | "PARTIAL" | "UNPAID" =
        newTotalAmount === 0
          ? "PAID"
          : newPaidAmount >= newTotalAmount
            ? "PAID"
            : newPaidAmount > 0
              ? "PARTIAL"
              : "UNPAID";

      const voucherCode = order.id.slice(-6).toUpperCase();

      await tx.salesReturn.create({
        data: {
          userId: user.id,
          orderId: order.id,
          customerId: order.customerId,
          returnDate: parsed.data.returnDate,
          totalAmount: returnTotal,
          creditReduced,
          cashRefundAmount,
          refundMethod: cashRefundAmount > 0 ? parsed.data.refundMethod : null,
          note: parsed.data.note || null,
          items: {
            create: returnLines,
          },
        },
      });

      for (const rl of returnLines) {
        await tx.orderItem.update({
          where: { id: rl.orderItemId },
          data: { returnedQty: { increment: rl.quantity } },
        });

        await tx.stockAdjustment.create({
          data: {
            userId: user.id,
            productId: rl.productId,
            date: parsed.data.returnDate,
            quantity: rl.quantity,
            reason: "SALES_RETURN",
            note: `Return from Voucher #${voucherCode}${
              parsed.data.note ? ` (${parsed.data.note})` : ""
            }`,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          subtotal: newSubtotal,
          totalAmount: newTotalAmount,
          paidAmount: newPaidAmount,
          status: newStatus,
        },
      });

      if (cashRefundAmount > 0) {
        await tx.customerPayment.create({
          data: {
            userId: user.id,
            customerId: order.customerId,
            orderId: order.id,
            date: parsed.data.returnDate,
            amount: -cashRefundAmount,
            paymentMethod: parsed.data.refundMethod,
            note: `Sales Return Refund (#${voucherCode})`,
          },
        });
      }
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to process sales return",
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