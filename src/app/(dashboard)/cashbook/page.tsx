import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import { PAYMENT_METHODS } from "@/lib/constants";
import CashbookClient, {
  type ChannelBalance,
  type CashbookEntryRow,
} from "@/components/cashbook/CashbookClient";

export default async function CashbookPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [
    customerPayments,
    legacyOrders,
    supplierPayments,
    expenses,
    cashbookEntries,
  ] = await Promise.all([
    prisma.customerPayment.groupBy({
      by: ["paymentMethod"],
      where: { userId: user.id, deletedAt: null },
      _sum: { amount: true },
    }),
    prisma.order.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        paidAmount: { gt: 0 },
        payments: { none: { deletedAt: null } },
      },
      select: { paymentMethod: true, paidAmount: true },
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
    prisma.cashbookEntry.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const inflowMap = new Map<string, number>();
  const outflowMap = new Map<string, number>();

  // 1. Customer sales & debt collections (+)
  for (const cp of customerPayments) {
    inflowMap.set(
      cp.paymentMethod,
      (inflowMap.get(cp.paymentMethod) ?? 0) + (cp._sum.amount ?? 0)
    );
  }
  for (const ord of legacyOrders) {
    if (ord.paymentMethod) {
      inflowMap.set(
        ord.paymentMethod,
        (inflowMap.get(ord.paymentMethod) ?? 0) + ord.paidAmount
      );
    }
  }

  // 2. Supplier payments & operating expenses (-)
  for (const sp of supplierPayments) {
    outflowMap.set(
      sp.paymentMethod,
      (outflowMap.get(sp.paymentMethod) ?? 0) + (sp._sum.amount ?? 0)
    );
  }
  for (const exp of expenses) {
    outflowMap.set(
      exp.paymentMethod,
      (outflowMap.get(exp.paymentMethod) ?? 0) + (exp._sum.amount ?? 0)
    );
  }

  // 3. Contra Transfers, Capital Injections & Owner Drawings
  let totalCapitalIn = 0;
  let totalOwnerDrawings = 0;

  for (const entry of cashbookEntries) {
    if (entry.type === "CAPITAL_IN" && entry.toMethod) {
      totalCapitalIn += entry.amount;
      inflowMap.set(
        entry.toMethod,
        (inflowMap.get(entry.toMethod) ?? 0) + entry.amount
      );
    } else if (entry.type === "OWNER_DRAWING" && entry.fromMethod) {
      totalOwnerDrawings += entry.amount;
      outflowMap.set(
        entry.fromMethod,
        (outflowMap.get(entry.fromMethod) ?? 0) + entry.amount
      );
    } else if (
      entry.type === "TRANSFER" &&
      entry.fromMethod &&
      entry.toMethod
    ) {
      outflowMap.set(
        entry.fromMethod,
        (outflowMap.get(entry.fromMethod) ?? 0) + entry.amount
      );
      inflowMap.set(
        entry.toMethod,
        (inflowMap.get(entry.toMethod) ?? 0) + entry.amount
      );
    }
  }

  const channelBalances: ChannelBalance[] = PAYMENT_METHODS.map((pm) => {
    const inflows = inflowMap.get(pm.value) ?? 0;
    const outflows = outflowMap.get(pm.value) ?? 0;
    return {
      method: pm.value,
      label: pm.shortLabel,
      inflows,
      outflows,
      balance: inflows - outflows,
    };
  });

  const rows: CashbookEntryRow[] = cashbookEntries.map((e) => ({
    id: e.id,
    date: e.date,
    type: e.type,
    fromMethod: e.fromMethod,
    toMethod: e.toMethod,
    amount: e.amount,
    note: e.note,
  }));

  return (
    <CashbookClient
      channelBalances={channelBalances}
      entries={rows}
      totalCapitalIn={totalCapitalIn}
      totalOwnerDrawings={totalOwnerDrawings}
      todayISO={getTodayYangonISO()}
    />
  );
}