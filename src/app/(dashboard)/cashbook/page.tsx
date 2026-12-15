import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import { PAYMENT_METHODS, type PaymentMethodValue } from "@/lib/constants";
import { getDailyClosingPreviewAction } from "@/actions/closing.actions";
import CashbookClient, {
  type WalletSummary,
  type CashbookLedgerRow,
} from "@/components/cashbook/CashbookClient";

export default async function CashbookPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const todayISO = getTodayYangonISO();

  const [
    customerPayments,
    legacyOrders,
    supplierPayments,
    expenses,
    cashbookEntries,
    closingPreview,
  ] = await Promise.all([
    prisma.customerPayment.findMany({
      where: { userId: user.id, deletedAt: null },
      include: { customer: { select: { name: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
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
    }),
    prisma.supplierPayment.findMany({
      where: { userId: user.id, deletedAt: null },
      include: { supplier: { select: { name: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.expense.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.cashbookEntry.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    getDailyClosingPreviewAction(todayISO),
  ]);

  const inTotals = new Map<PaymentMethodValue, number>();
  const outTotals = new Map<PaymentMethodValue, number>();

  for (const pm of PAYMENT_METHODS) {
    inTotals.set(pm.value, 0);
    outTotals.set(pm.value, 0);
  }

  const rows: CashbookLedgerRow[] = [];

  for (const cp of customerPayments) {
    const m = cp.paymentMethod as PaymentMethodValue;
    inTotals.set(m, (inTotals.get(m) ?? 0) + cp.amount);
    rows.push({
      id: `cp-${cp.id}`,
      rawId: cp.id,
      date: cp.date,
      createdAt: cp.createdAt.toISOString(),
      kind: "CUSTOMER_IN",
      label: `Received from ${cp.customer.name}`,
      fromMethod: null,
      toMethod: m,
      amount: cp.amount,
      note: cp.note,
      canVoid: false,
    });
  }

  for (const ord of legacyOrders) {
    if (!ord.paymentMethod) continue;
    const m = ord.paymentMethod as PaymentMethodValue;
    inTotals.set(m, (inTotals.get(m) ?? 0) + ord.paidAmount);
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
    outTotals.set(m, (outTotals.get(m) ?? 0) + sp.amount);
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
    outTotals.set(m, (outTotals.get(m) ?? 0) + ex.amount);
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

    if (cb.type === "CAPITAL_IN" && toM) {
      inTotals.set(toM, (inTotals.get(toM) ?? 0) + cb.amount);
    } else if (cb.type === "OWNER_DRAWING" && fromM) {
      outTotals.set(fromM, (outTotals.get(fromM) ?? 0) + cb.amount);
    } else if (cb.type === "TRANSFER") {
      if (fromM) outTotals.set(fromM, (outTotals.get(fromM) ?? 0) + cb.amount);
      if (toM) inTotals.set(toM, (inTotals.get(toM) ?? 0) + cb.amount);
    }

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
      entries={rows}
      todayISO={todayISO}
      initialClosingPreview={closingPreview}
    />
  );
}
