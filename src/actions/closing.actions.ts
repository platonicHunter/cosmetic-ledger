"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getTodayYangonISO } from "@/lib/date";
import { assertDateUnlocked } from "@/lib/period-lock";
import { PAYMENT_METHODS, type PaymentMethodValue } from "@/lib/constants";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

export type DailyClosingRecord = {
  id: string;
  date: string;
  openingCash: number;
  cashSalesIn: number;
  cashOtherIn: number;
  cashExpensesOut: number;
  cashOtherOut: number;
  expectedCash: number;
  actualCash: number;
  difference: number;
  note: string | null;
  closedAt: string;
};

export type DailyClosingPreview = {
  date: string;
  suggestedOpeningCash: number;
  cashSalesIn: number;
  cashOtherIn: number;
  cashExpensesOut: number;
  cashOtherOut: number;
  expectedCash: number;
  channelTotals: Record<PaymentMethodValue, number>;
  existingClosing: DailyClosingRecord | null;
  recentClosings: DailyClosingRecord[];
};

async function computeDailyCashFigures(userId: string, dateISO: string) {
  const [
    prevClosing,
    dayCustPayments,
    dayLegacyOrders,
    dayExpenses,
    daySupplierPayments,
    dayCashbook,
  ] = await Promise.all([
    prisma.dailyClosing.findFirst({
      where: { userId, date: { lt: dateISO } },
      orderBy: { date: "desc" },
      select: { actualCash: true },
    }),
    prisma.customerPayment.findMany({
      where: { userId, date: dateISO, deletedAt: null },
      select: { amount: true, paymentMethod: true },
    }),
    prisma.order.findMany({
      where: {
        userId,
        deletedAt: null,
        paidAmount: { gt: 0 },
        paymentMethod: { not: null },
        payments: { none: { deletedAt: null } },
      },
      select: {
        orderDate: true,
        paidDate: true,
        paidAmount: true,
        paymentMethod: true,
      },
    }),
    prisma.expense.findMany({
      where: { userId, date: dateISO, deletedAt: null },
      select: { amount: true, paymentMethod: true },
    }),
    prisma.supplierPayment.findMany({
      where: { userId, date: dateISO, deletedAt: null },
      select: { amount: true, paymentMethod: true },
    }),
    prisma.cashbookEntry.findMany({
      where: { userId, date: dateISO, deletedAt: null },
      select: {
        type: true,
        amount: true,
        fromMethod: true,
        toMethod: true,
      },
    }),
  ]);

  let suggestedOpeningCash = 0;

  if (prevClosing) {
    suggestedOpeningCash = prevClosing.actualCash;
  } else {
    // Fallback: compute cumulative net CASH balance strictly before dateISO
    const [priorCust, priorLegacy, priorExp, priorSup, priorCb] =
      await Promise.all([
        prisma.customerPayment.aggregate({
          where: {
            userId,
            date: { lt: dateISO },
            paymentMethod: "CASH",
            deletedAt: null,
          },
          _sum: { amount: true },
        }),
        prisma.order.findMany({
          where: {
            userId,
            deletedAt: null,
            paidAmount: { gt: 0 },
            paymentMethod: "CASH",
            payments: { none: { deletedAt: null } },
          },
          select: { orderDate: true, paidDate: true, paidAmount: true },
        }),
        prisma.expense.aggregate({
          where: {
            userId,
            date: { lt: dateISO },
            paymentMethod: "CASH",
            deletedAt: null,
          },
          _sum: { amount: true },
        }),
        prisma.supplierPayment.aggregate({
          where: {
            userId,
            date: { lt: dateISO },
            paymentMethod: "CASH",
            deletedAt: null,
          },
          _sum: { amount: true },
        }),
        prisma.cashbookEntry.findMany({
          where: { userId, date: { lt: dateISO }, deletedAt: null },
          select: {
            type: true,
            amount: true,
            fromMethod: true,
            toMethod: true,
          },
        }),
      ]);

    let priorCash = priorCust._sum.amount ?? 0;
    for (const ord of priorLegacy) {
      const effectiveDate = ord.paidDate || ord.orderDate;
      if (effectiveDate < dateISO) {
        priorCash += ord.paidAmount;
      }
    }
    priorCash -= priorExp._sum.amount ?? 0;
    priorCash -= priorSup._sum.amount ?? 0;

    for (const cb of priorCb) {
      if (cb.type === "CAPITAL_IN" && cb.toMethod === "CASH") {
        priorCash += cb.amount;
      } else if (cb.type === "OWNER_DRAWING" && cb.fromMethod === "CASH") {
        priorCash -= cb.amount;
      } else if (cb.type === "TRANSFER") {
        if (cb.fromMethod === "CASH") priorCash -= cb.amount;
        if (cb.toMethod === "CASH") priorCash += cb.amount;
      }
    }

    suggestedOpeningCash = Math.max(0, priorCash);
  }

  let cashSalesIn = 0;
  let cashOtherIn = 0;
  let cashExpensesOut = 0;
  let cashOtherOut = 0;

  const channelTotals = Object.fromEntries(
    PAYMENT_METHODS.map((pm) => [pm.value, 0]),
  ) as Record<PaymentMethodValue, number>;

  for (const cp of dayCustPayments) {
    const method = cp.paymentMethod as PaymentMethodValue;
    channelTotals[method] = (channelTotals[method] ?? 0) + cp.amount;
    if (method === "CASH") {
      if (cp.amount >= 0) {
        cashSalesIn += cp.amount;
      } else {
        // Negative CustomerPayment represents a Cash Sales Return Refund
        cashOtherOut += Math.abs(cp.amount);
      }
    }
  }

  for (const ord of dayLegacyOrders) {
    const effectiveDate = ord.paidDate || ord.orderDate;
    if (effectiveDate !== dateISO || !ord.paymentMethod) continue;
    const method = ord.paymentMethod as PaymentMethodValue;
    channelTotals[method] = (channelTotals[method] ?? 0) + ord.paidAmount;
    if (method === "CASH") {
      cashSalesIn += ord.paidAmount;
    }
  }

  for (const ex of dayExpenses) {
    if (ex.paymentMethod === "CASH") {
      cashExpensesOut += ex.amount;
    }
  }

  for (const sp of daySupplierPayments) {
    if (sp.paymentMethod === "CASH") {
      cashOtherOut += sp.amount;
    }
  }

  for (const cb of dayCashbook) {
    if (cb.type === "CAPITAL_IN" && cb.toMethod === "CASH") {
      cashOtherIn += cb.amount;
    } else if (cb.type === "OWNER_DRAWING" && cb.fromMethod === "CASH") {
      cashOtherOut += cb.amount;
    } else if (cb.type === "TRANSFER") {
      if (cb.fromMethod === "CASH") cashOtherOut += cb.amount;
      if (cb.toMethod === "CASH") cashOtherIn += cb.amount;
    }
  }

  return {
    suggestedOpeningCash,
    cashSalesIn,
    cashOtherIn,
    cashExpensesOut,
    cashOtherOut,
    channelTotals,
  };
}

export async function getDailyClosingPreviewAction(
  dateInput?: string,
): Promise<DailyClosingPreview> {
  const user = await requireUser();
  const dateISO =
    dateInput && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
      ? dateInput
      : getTodayYangonISO();

  const [figures, existing, recent] = await Promise.all([
    computeDailyCashFigures(user.id, dateISO),
    prisma.dailyClosing.findUnique({
      where: { userId_date: { userId: user.id, date: dateISO } },
    }),
    prisma.dailyClosing.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      take: 14,
    }),
  ]);

  const openingToUse = existing
    ? existing.openingCash
    : figures.suggestedOpeningCash;
  const expectedCash =
    openingToUse +
    figures.cashSalesIn +
    figures.cashOtherIn -
    figures.cashExpensesOut -
    figures.cashOtherOut;

  return {
    date: dateISO,
    suggestedOpeningCash: figures.suggestedOpeningCash,
    cashSalesIn: figures.cashSalesIn,
    cashOtherIn: figures.cashOtherIn,
    cashExpensesOut: figures.cashExpensesOut,
    cashOtherOut: figures.cashOtherOut,
    expectedCash,
    channelTotals: figures.channelTotals,
    existingClosing: existing
      ? {
          id: existing.id,
          date: existing.date,
          openingCash: existing.openingCash,
          cashSalesIn: existing.cashSalesIn,
          cashOtherIn: existing.cashOtherIn,
          cashExpensesOut: existing.cashExpensesOut,
          cashOtherOut: existing.cashOtherOut,
          expectedCash: existing.expectedCash,
          actualCash: existing.actualCash,
          difference: existing.difference,
          note: existing.note,
          closedAt: existing.closedAt.toISOString(),
        }
      : null,
    recentClosings: recent.map((r) => ({
      id: r.id,
      date: r.date,
      openingCash: r.openingCash,
      cashSalesIn: r.cashSalesIn,
      cashOtherIn: r.cashOtherIn,
      cashExpensesOut: r.cashExpensesOut,
      cashOtherOut: r.cashOtherOut,
      expectedCash: r.expectedCash,
      actualCash: r.actualCash,
      difference: r.difference,
      note: r.note,
      closedAt: r.closedAt.toISOString(),
    })),
  };
}

const saveDailyClosingSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid closing date"),
  openingCash: z.coerce
    .number()
    .int()
    .min(0, "Opening cash cannot be negative"),
  actualCash: z.coerce.number().int().min(0, "Actual cash cannot be negative"),
  note: z.string().trim().optional(),
});

export async function saveDailyClosingAction(
  input: z.input<typeof saveDailyClosingSchema>,
) {
  const user = await requireUser();
  const parsed = saveDailyClosingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  try {
    await assertDateUnlocked(user.id, parsed.data.date);

    const figures = await computeDailyCashFigures(user.id, parsed.data.date);
    const expectedCash =
      parsed.data.openingCash +
      figures.cashSalesIn +
      figures.cashOtherIn -
      figures.cashExpensesOut -
      figures.cashOtherOut;
    const difference = parsed.data.actualCash - expectedCash;

    await prisma.dailyClosing.upsert({
      where: {
        userId_date: { userId: user.id, date: parsed.data.date },
      },
      update: {
        openingCash: parsed.data.openingCash,
        cashSalesIn: figures.cashSalesIn,
        cashOtherIn: figures.cashOtherIn,
        cashExpensesOut: figures.cashExpensesOut,
        cashOtherOut: figures.cashOtherOut,
        expectedCash,
        actualCash: parsed.data.actualCash,
        difference,
        note: parsed.data.note || null,
        closedAt: new Date(),
      },
      create: {
        userId: user.id,
        date: parsed.data.date,
        openingCash: parsed.data.openingCash,
        cashSalesIn: figures.cashSalesIn,
        cashOtherIn: figures.cashOtherIn,
        cashExpensesOut: figures.cashExpensesOut,
        cashOtherOut: figures.cashOtherOut,
        expectedCash,
        actualCash: parsed.data.actualCash,
        difference,
        note: parsed.data.note || null,
      },
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to save daily closing",
    };
  }

  revalidatePath("/cashbook");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}

export async function deleteDailyClosingAction(closingId: string) {
  const user = await requireUser();
  const record = await prisma.dailyClosing.findFirst({
    where: { id: closingId, userId: user.id },
  });
  if (!record) return { error: "Daily closing record not found" };

  try {
    await assertDateUnlocked(user.id, record.date);
    await prisma.dailyClosing.delete({
      where: { id: closingId },
    });
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Failed to delete daily closing",
    };
  }

  revalidatePath("/cashbook");
  revalidatePath("/reports");
  revalidatePath("/");
  return { success: true };
}
