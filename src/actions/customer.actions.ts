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

const customerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required"),
  phone: z.string().trim().optional(),
  openingBalance: z.coerce.number().int().min(0).default(0),
  note: z.string().trim().optional(),
});

export async function createCustomerAction(
  input: z.input<typeof customerSchema>,
) {
  const user = await requireUser();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const exists = await prisma.customer.findUnique({
    where: { userId_name: { userId: user.id, name: parsed.data.name } },
  });
  if (exists) {
    return { error: "A customer with this name already exists" };
  }

  const customer = await prisma.customer.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      openingBalance: parsed.data.openingBalance,
      note: parsed.data.note || null,
    },
  });

  revalidatePath("/customers");
  revalidatePath("/sales");
  return { success: true, customerId: customer.id };
}

export async function updateCustomerAction(
  customerId: string,
  input: z.input<typeof customerSchema>,
) {
  const user = await requireUser();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const customer = await prisma.customer.findFirst({
    where: { id: customerId, userId: user.id },
  });
  if (!customer) return { error: "Customer not found" };

  const conflict = await prisma.customer.findFirst({
    where: {
      userId: user.id,
      name: parsed.data.name,
      NOT: { id: customerId },
    },
  });
  if (conflict) {
    return { error: "Another customer already uses this name" };
  }

  await prisma.customer.update({
    where: { id: customerId },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      openingBalance: parsed.data.openingBalance,
      note: parsed.data.note || null,
    },
  });

  revalidatePath("/customers");
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/sales");
  return { success: true };
}

export async function toggleArchiveCustomerAction(customerId: string) {
  const user = await requireUser();
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, userId: user.id },
  });
  if (!customer) return { error: "Customer not found" };

  await prisma.customer.update({
    where: { id: customerId },
    data: { isArchived: !customer.isArchived },
  });

  revalidatePath("/customers");
  revalidatePath("/sales");
  return { success: true };
}

const customerPaymentSchema = z.object({
  customerId: z.string().min(1, "Please select a customer"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  amount: z.coerce.number().int().min(1, "Payment amount must be at least 1"),
  paymentMethod: z.enum(["CASH", "KPAY", "WAVEPAY", "AYAPAY"]),
  note: z.string().trim().optional(),
});

export async function createCustomerPaymentAction(
  input: z.input<typeof customerPaymentSchema>,
) {
  const user = await requireUser();
  const parsed = customerPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const customer = await prisma.customer.findFirst({
    where: { id: parsed.data.customerId, userId: user.id },
  });
  if (!customer) return { error: "Customer not found" };

  try {
    await assertDateUnlocked(user.id, parsed.data.date);

    await prisma.$transaction(async (tx) => {
      let remaining = parsed.data.amount;

      if (customer.openingBalance > 0) {
        const unlinkedPaidAgg = await tx.customerPayment.aggregate({
          where: {
            userId: user.id,
            customerId: customer.id,
            orderId: null,
            deletedAt: null,
          },
          _sum: { amount: true },
        });
        const alreadyPaidOpening = unlinkedPaidAgg._sum.amount ?? 0;
        const openingDue = Math.max(
          0,
          customer.openingBalance - alreadyPaidOpening,
        );

        if (openingDue > 0 && remaining > 0) {
          const allocOpening = Math.min(remaining, openingDue);
          await tx.customerPayment.create({
            data: {
              userId: user.id,
              customerId: customer.id,
              orderId: null,
              date: parsed.data.date,
              amount: allocOpening,
              paymentMethod: parsed.data.paymentMethod,
              note: parsed.data.note || "Opening balance payment",
            },
          });
          remaining -= allocOpening;
        }
      }

      if (remaining > 0) {
        const openOrders = await tx.order.findMany({
          where: {
            userId: user.id,
            customerId: customer.id,
            deletedAt: null,
            status: { in: ["UNPAID", "PARTIAL"] },
          },
          orderBy: [{ orderDate: "asc" }, { createdAt: "asc" }],
        });

        for (const ord of openOrders) {
          if (remaining <= 0) break;
          const orderDue = Math.max(0, ord.totalAmount - ord.paidAmount);
          if (orderDue <= 0) continue;

          const alloc = Math.min(remaining, orderDue);
          const newPaid = ord.paidAmount + alloc;
          const newStatus: "PAID" | "PARTIAL" =
            newPaid >= ord.totalAmount ? "PAID" : "PARTIAL";

          await tx.customerPayment.create({
            data: {
              userId: user.id,
              customerId: customer.id,
              orderId: ord.id,
              date: parsed.data.date,
              amount: alloc,
              paymentMethod: parsed.data.paymentMethod,
              note:
                parsed.data.note ||
                `Credit settlement (#${ord.id.slice(-6).toUpperCase()})`,
            },
          });

          await tx.order.update({
            where: { id: ord.id },
            data: {
              paidAmount: newPaid,
              status: newStatus,
              paymentMethod: ord.paymentMethod ?? parsed.data.paymentMethod,
              paidDate: parsed.data.date,
            },
          });

          remaining -= alloc;
        }
      }

      if (remaining > 0) {
        await tx.customerPayment.create({
          data: {
            userId: user.id,
            customerId: customer.id,
            orderId: null,
            date: parsed.data.date,
            amount: remaining,
            paymentMethod: parsed.data.paymentMethod,
            note: parsed.data.note || null,
          },
        });
      }
    });
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to record customer payment",
    };
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${customer.id}`);
  revalidatePath("/sales");
  revalidatePath("/cashbook");
  revalidatePath("/");
  return { success: true };
}

export async function deleteCustomerPaymentAction(paymentId: string) {
  const user = await requireUser();
  const payment = await prisma.customerPayment.findFirst({
    where: { id: paymentId, userId: user.id, deletedAt: null },
  });
  if (!payment) return { error: "Payment record not found" };

  try {
    await assertDateUnlocked(user.id, payment.date);

    await prisma.$transaction(async (tx) => {
      await tx.customerPayment.update({
        where: { id: paymentId },
        data: { deletedAt: new Date() },
      });

      if (payment.orderId) {
        const order = await tx.order.findFirst({
          where: { id: payment.orderId, userId: user.id, deletedAt: null },
          include: {
            payments: { where: { deletedAt: null }, select: { amount: true } },
          },
        });
        if (order) {
          const remainingPaid = Math.max(
            0,
            order.payments.reduce((s, p) => s + p.amount, 0),
          );
          const status: "PAID" | "PARTIAL" | "UNPAID" =
            remainingPaid >= order.totalAmount
              ? "PAID"
              : remainingPaid > 0
                ? "PARTIAL"
                : "UNPAID";
          await tx.order.update({
            where: { id: order.id },
            data: {
              paidAmount: remainingPaid,
              status,
            },
          });
        }
      }
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to void customer payment",
    };
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${payment.customerId}`);
  revalidatePath("/sales");
  revalidatePath("/cashbook");
  revalidatePath("/");
  return { success: true };
}
