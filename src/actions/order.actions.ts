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

function isSerializationError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = "code" in err ? String((err as { code?: unknown }).code) : "";
  const msg =
    "message" in err ? String((err as { message?: unknown }).message) : "";
  return (
    code === "P2034" ||
    msg.includes("could not serialize access") ||
    msg.includes("deadlock detected")
  );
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
  let createdOrderId: string | undefined;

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

    // Retry up to 2 times if concurrent checkout triggers PostgreSQL Serializable conflict
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await prisma.$transaction(
          async (tx) => {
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

            // Duplicate Order Guard: prevent double-submit within 10 seconds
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

            const duplicateMatch = recentCandidates.find(
              (cand) =>
                buildLineFingerprint(cand.items) === incomingFingerprint,
            );

            if (duplicateMatch) {
              duplicatePrevented = true;
              createdOrderId = duplicateMatch.id;
              return;
            }

            // Atomic Stock Verification inside Serializable Transaction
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

            createdOrderId = order.id;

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
          },
          { isolationLevel: "Serializable" },
        );
        break;
      } catch (txErr) {
        if (attempt === 0 && isSerializationError(txErr)) {
          continue;
        }
        throw txErr;
      }
    }
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to record sales order",
    };
  }

  if (!duplicatePrevented) {
    revalidatePath("/sales");
    revalidatePath("/pos");
    revalidatePath("/customers");
    revalidatePath("/products");
    revalidatePath("/cashbook");
    revalidatePath("/reports");
    revalidatePath("/");
  }

  return { success: true, orderId: createdOrderId };
}

export async function deleteSaleAction(orderId: string, voidReason?: string) {
  const user = await requireUser();

  if (voidReason !== undefined && voidReason.trim().length < 2) {
    return { error: "ဘောင်ချာပယ်ဖျက်ရသည့် အကြောင်းအရင်း ထည့်သွင်းပါ" };
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: user.id, deletedAt: null },
    select: {
      id: true,
      customerId: true,
      orderDate: true,
      returns: { select: { id: true } },
    },
  });
  if (!order) return { error: "Sales record not found" };

  try {
    await assertDateUnlocked(user.id, order.orderDate);

    const now = new Date();
    const voucherCode = order.id.slice(-6).toUpperCase();
    const resolvedReason = voidReason?.trim() || `Voided by ${user.name}`;

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: {
          deletedAt: now,
          voidReason: resolvedReason,
        },
      });

      // Void all linked customer payments & cash refunds on this order
      await tx.customerPayment.updateMany({
        where: { orderId, userId: user.id, deletedAt: null },
        data: { deletedAt: now },
      });

      // Void previous SALES_RETURN stock additions so stock is not double-restored
      if (order.returns.length > 0) {
        await tx.stockAdjustment.updateMany({
          where: {
            userId: user.id,
            reason: "SALES_RETURN",
            deletedAt: null,
            note: { startsWith: `Return from Voucher #${voucherCode}` },
          },
          data: { deletedAt: now },
        });
      }
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to void sale",
    };
  }

  revalidatePath("/sales");
  revalidatePath("/pos");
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
  note: z
    .string()
    .trim()
    .min(2, "ပစ္စည်းပြန်သွင်းရသည့် အကြောင်းအရင်း ထည့်သွင်းပါ"),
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

  let customerId = "";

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
      customerId = order.customerId;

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

      // Prorate order-level discount across returned items and cap cash refund to paidAmount
      const ratio =
        order.subtotal > 0 ? Math.min(1, returnTotal / order.subtotal) : 0;
      const discountAdj = Math.min(
        order.discount,
        Math.round(order.discount * ratio),
      );
      const netReturnValue = Math.max(0, returnTotal - discountAdj);

      const unpaidBefore = Math.max(0, order.totalAmount - order.paidAmount);
      const creditReduced = Math.min(unpaidBefore, netReturnValue);
      const cashRefundAmount = Math.min(
        order.paidAmount,
        Math.max(0, netReturnValue - creditReduced),
      );

      const newSubtotal = Math.max(0, order.subtotal - returnTotal);
      const newDiscount = Math.max(0, order.discount - discountAdj);
      const newTotalAmount = Math.max(0, order.totalAmount - netReturnValue);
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
      const auditReason = parsed.data.note || "Customer return";

      await tx.salesReturn.create({
        data: {
          userId: user.id,
          orderId: order.id,
          customerId: order.customerId,
          returnDate: parsed.data.returnDate,
          totalAmount: netReturnValue,
          creditReduced,
          cashRefundAmount,
          refundMethod: cashRefundAmount > 0 ? parsed.data.refundMethod : null,
          note: auditReason,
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
            note: `Return from Voucher #${voucherCode} (${auditReason})`,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          subtotal: newSubtotal,
          discount: newDiscount,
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
            note: `Sales Return Refund (#${voucherCode}) — ${auditReason}`,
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
  revalidatePath("/pos");
  revalidatePath("/customers");
  if (customerId) revalidatePath(`/customers/${customerId}`);
  revalidatePath("/products");
  revalidatePath("/cashbook");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}
