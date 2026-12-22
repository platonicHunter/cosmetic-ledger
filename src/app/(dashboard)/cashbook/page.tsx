import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import { PAYMENT_METHODS, type PaymentMethodValue } from "@/lib/constants";
import { getDailyClosingPreviewAction } from "@/actions/closing.actions";
import CashbookClient, {
  type WalletSummary,
  type CashbookLedgerRow,
} from "@/components/cashbook/CashbookClient";

export default async function CashbookPage() {
  const user = await getSessionUser();
  if (!user) redirect("/api/auth/clear-session");
  const isLocked =
    !user.isActive ||
    (user.role === "USER" &&
      Boolean(
        user.subscriptionEndsAt &&
        user.subscriptionEndsAt < getTodayYangonISO(),
      ));
  if (isLocked) return null;

  const todayISO = getTodayYangonISO();

  const [
    custPayInSums,
    custPayRefundSums,
    legacyOrderSums,
    supPaySums,
    expenseSums,
    cashbookInSums,
    cashbookOutSums,
    customerPayments,
    legacyOrders,
    supplierPayments,
    expenses,
    cashbookEntries,
    closingPreview,
  ] = await Promise.all([
    // 1. DB-level Aggregations for Wallet Balances
    prisma.customerPayment.groupBy({
      by: ["paymentMethod"],
      where: { userId: user.id, deletedAt: null, amount: { gt: 0 } },
      _sum: { amount: true },
    }),
    prisma.customerPayment.groupBy({
      by: ["paymentMethod"],
      where: { userId: user.id, deletedAt: null, amount: { lt: 0 } },
      _sum: { amount: true },
    }),
    prisma.order.groupBy({
      by: ["paymentMethod"],
      where: {
        userId: user.id,
        deletedAt: null,
        paidAmount: { gt: 0 },
        paymentMethod: { not: null },
        payments: { none: { deletedAt: null } },
      },
      _sum: { paidAmount: true },
    }),
    prisma.supplierPayment.groupBy({
      by: ["paymentMethod"],
      where: { userId: user.id, deletedAt: null },
      _sum: { amount: true },
    }),
    prisma.expense.groupBy({
      by: ["paymentMethod"],
      where: { userId: user.id, deletedAt: null },
      _sum: { amount: true },
    }),
    prisma.cashbookEntry.groupBy({
      by: ["toMethod"],
      where: {
        userId: user.id,
        deletedAt: null,
        type: { in: ["CAPITAL_IN", "TRANSFER"] },
        toMethod: { not: null },
      },
      _sum: { amount: true },
    }),
    prisma.cashbookEntry.groupBy({
      by: ["fromMethod"],
      where: {
        userId: user.id,
        deletedAt: null,
        type: { in: ["OWNER_DRAWING", "TRANSFER"] },
        fromMethod: { not: null },
      },
      _sum: { amount: true },
    }),

    // 2. Recent Ledger Rows (Bounded to 120 per table for fast rendering)
    prisma.customerPayment.findMany({
      where: { userId: user.id, deletedAt: null },
      include: { customer: { select: { name: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 120,
    }),
    prisma.order.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        paidAmount: { gt: 0 },
        paymentMethod: { not: null },
        payments: { none: { deletedAt: null } },
      },
      include: { customer: { select: { name: true } } },
      orderBy: [{ orderDate: "desc" }, { createdAt: "desc" }],
      take: 120,
    }),
    prisma.supplierPayment.findMany({
      where: { userId: user.id, deletedAt: null },
      include: { supplier: { select: { name: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 120,
    }),
    prisma.expense.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 120,
    }),
    prisma.cashbookEntry.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 120,
    }),
    getDailyClosingPreviewAction(todayISO),
  ]);

  const inTotals = new Map<PaymentMethodValue, number>();
  const outTotals = new Map<PaymentMethodValue, number>();

  for (const pm of PAYMENT_METHODS) {
    inTotals.set(pm.value, 0);
    outTotals.set(pm.value, 0);
  }

  for (const row of custPayInSums) {
    const m = row.paymentMethod as PaymentMethodValue;
    inTotals.set(m, (inTotals.get(m) ?? 0) + (row._sum.amount ?? 0));
  }
  for (const row of legacyOrderSums) {
    if (!row.paymentMethod) continue;
    const m = row.paymentMethod as PaymentMethodValue;
    inTotals.set(m, (inTotals.get(m) ?? 0) + (row._sum.paidAmount ?? 0));
  }
  for (const row of cashbookInSums) {
    if (!row.toMethod) continue;
    const m = row.toMethod as PaymentMethodValue;
    inTotals.set(m, (inTotals.get(m) ?? 0) + (row._sum.amount ?? 0));
  }

  for (const row of custPayRefundSums) {
    const m = row.paymentMethod as PaymentMethodValue;
    outTotals.set(m, (outTotals.get(m) ?? 0) + Math.abs(row._sum.amount ?? 0));
  }
  for (const row of supPaySums) {
    const m = row.paymentMethod as PaymentMethodValue;
    outTotals.set(m, (outTotals.get(m) ?? 0) + (row._sum.amount ?? 0));
  }
  for (const row of expenseSums) {
    const m = row.paymentMethod as PaymentMethodValue;
    outTotals.set(m, (outTotals.get(m) ?? 0) + (row._sum.amount ?? 0));
  }
  for (const row of cashbookOutSums) {
    if (!row.fromMethod) continue;
    const m = row.fromMethod as PaymentMethodValue;
    outTotals.set(m, (outTotals.get(m) ?? 0) + (row._sum.amount ?? 0));
  }

  const rows: CashbookLedgerRow[] = [];

  for (const cp of customerPayments) {
    const m = cp.paymentMethod as PaymentMethodValue;
    const isRefund = cp.amount < 0;
    rows.push({
      id: `cp-${cp.id}`,
      rawId: cp.id,
      date: cp.date,
      createdAt: cp.createdAt.toISOString(),
      kind: isRefund ? "REFUND_OUT" : "CUSTOMER_IN",
      label: isRefund
        ? `Refunded to ${cp.customer.name}`
        : `Received from ${cp.customer.name}`,
      fromMethod: isRefund ? m : null,
      toMethod: isRefund ? null : m,
      amount: Math.abs(cp.amount),
      note: cp.note,
      canVoid: false,
    });
  }

  for (const ord of legacyOrders) {
    if (!ord.paymentMethod) continue;
    const m = ord.paymentMethod as PaymentMethodValue;
    rows.push({
      id: `ord-${ord.id}`,
      rawId: ord.id,
      date: ord.paidDate || ord.orderDate,
      createdAt: ord.createdAt.toISOString(),
      kind: "CUSTOMER_IN",
      label: `Sale payment — ${ord.customer.name}`,
      fromMethod: null,
      toMethod: m,
      amount: ord.paidAmount,
      note: ord.note,
      canVoid: false,
    });
  }

  for (const sp of supplierPayments) {
    const m = sp.paymentMethod as PaymentMethodValue;
    rows.push({
      id: `sp-${sp.id}`,
      rawId: sp.id,
      date: sp.date,
      createdAt: sp.createdAt.toISOString(),
      kind: "SUPPLIER_OUT",
      label: `Paid to Supplier: ${sp.supplier.name}`,
      fromMethod: m,
      toMethod: null,
      amount: sp.amount,
      note: sp.note,
      canVoid: false,
    });
  }

  for (const ex of expenses) {
    const m = ex.paymentMethod as PaymentMethodValue;
    rows.push({
      id: `ex-${ex.id}`,
      rawId: ex.id,
      date: ex.date,
      createdAt: ex.createdAt.toISOString(),
      kind: "EXPENSE",
      label: `Expense: ${ex.title}`,
      fromMethod: m,
      toMethod: null,
      amount: ex.amount,
      note: ex.note,
      canVoid: false,
    });
  }

  for (const cb of cashbookEntries) {
    const fromM = (cb.fromMethod as PaymentMethodValue | null) ?? null;
    const toM = (cb.toMethod as PaymentMethodValue | null) ?? null;

    rows.push({
      id: `cb-${cb.id}`,
      rawId: cb.id,
      date: cb.date,
      createdAt: cb.createdAt.toISOString(),
      kind: cb.type as "TRANSFER" | "CAPITAL_IN" | "OWNER_DRAWING",
      label:
        cb.type === "CAPITAL_IN"
          ? "Owner Capital Injection"
          : cb.type === "OWNER_DRAWING"
            ? "Owner Drawing / Withdrawal"
            : "Internal Wallet Transfer",
      fromMethod: fromM,
      toMethod: toM,
      amount: cb.amount,
      note: cb.note,
      canVoid: true,
    });
  }

  rows.sort((a, b) =>
    a.date === b.date
      ? b.createdAt.localeCompare(a.createdAt)
      : b.date.localeCompare(a.date),
  );

  const wallets: WalletSummary[] = PAYMENT_METHODS.map((pm) => {
    const inflow = inTotals.get(pm.value) ?? 0;
    const outflow = outTotals.get(pm.value) ?? 0;
    return {
      method: pm.value,
      label: pm.shortLabel,
      badgeClass: pm.badgeClass,
      inflow,
      outflow,
      balance: inflow - outflow,
    };
  });

  return (
    <CashbookClient
      wallets={wallets}
      entries={rows.slice(0, 150)}
      todayISO={todayISO}
      initialClosingPreview={closingPreview}
    />
  );
}
