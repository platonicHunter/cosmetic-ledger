import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import { PAYMENT_METHODS } from "@/lib/constants";
import ReportsClient, {
  type PnLReportData,
} from "@/components/reports/ReportsClient";

function buildContinuousDates(fromISO: string, toISO: string): string[] {
  const [fy, fm, fd] = fromISO.split("-").map(Number);
  const [ty, tm, td] = toISO.split("-").map(Number);
  const startMs = Date.UTC(fy, fm - 1, fd);
  const endMs = Date.UTC(ty, tm - 1, td);
  const diffDays = Math.round((endMs - startMs) / 86_400_000);
  if (diffDays < 0 || diffDays > 92) return [];

  const dates: string[] = [];
  for (let i = 0; i <= diffDays; i++) {
    dates.push(new Date(startMs + i * 86_400_000).toISOString().slice(0, 10));
  }
  return dates;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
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
  const defaultFrom = `${todayISO.slice(0, 7)}-01`;
  const params = await searchParams;

  const isIso = (v?: string) => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));
  let fromDate = isIso(params.from) ? params.from! : defaultFrom;
  let toDate = isIso(params.to) ? params.to! : todayISO;
  if (fromDate > toDate) {
    [fromDate, toDate] = [toDate, fromDate];
  }

  const [orders, expenses, writeOffs, customerPayments] = await Promise.all([
    prisma.order.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        orderDate: { gte: fromDate, lte: toDate },
      },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, unit: true } },
          },
        },
        _count: { select: { payments: { where: { deletedAt: null } } } },
      },
    }),
    prisma.expense.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        date: { gte: fromDate, lte: toDate },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.stockAdjustment.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        date: { gte: fromDate, lte: toDate },
        reason: { in: ["DAMAGED", "EXPIRED"] },
      },
      include: {
        product: { select: { name: true, unit: true, defaultCostPrice: true } },
      },
    }),
    prisma.customerPayment.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        date: { gte: fromDate, lte: toDate },
      },
      select: { amount: true, paymentMethod: true },
    }),
  ]);

  let grossProductSales = 0;
  let totalDiscount = 0;
  let totalDeliveryFee = 0;
  let totalBilled = 0;
  let totalCollectedOnOrders = 0;
  let totalUnpaidDue = 0;
  let totalCogs = 0;

  const productPerfMap = new Map<
    string,
    {
      productId: string;
      name: string;
      unit: string;
      qtySold: number;
      revenue: number;
      profit: number;
    }
  >();

  const dailyMap = new Map<
    string,
    { sales: number; profit: number; expenses: number; orderCount: number }
  >();

  for (const o of orders) {
    grossProductSales += o.subtotal;
    totalDiscount += o.discount;
    totalDeliveryFee += o.deliveryFee;
    totalBilled += o.totalAmount;
    totalCollectedOnOrders += o.paidAmount;
    totalUnpaidDue += Math.max(0, o.totalAmount - o.paidAmount);

    let orderCost = 0;
    for (const it of o.items) {
      const netQty = Math.max(0, it.quantity - it.returnedQty);
      const itemCost = it.unitCost * netQty;
      const itemRevenue = netQty * it.unitPrice;
      totalCogs += itemCost;
      orderCost += itemCost;

      if (netQty > 0) {
        const existing = productPerfMap.get(it.productId) ?? {
          productId: it.productId,
          name: it.product.name,
          unit: it.product.unit || "pcs",
          qtySold: 0,
          revenue: 0,
          profit: 0,
        };
        existing.qtySold += netQty;
        existing.revenue += itemRevenue;
        existing.profit += itemRevenue - itemCost;
        productPerfMap.set(it.productId, existing);
      }
    }

    const orderNetProductRev = Math.max(0, o.subtotal - o.discount);
    const dayEntry = dailyMap.get(o.orderDate) ?? {
      sales: 0,
      profit: 0,
      expenses: 0,
      orderCount: 0,
    };
    dayEntry.sales += o.totalAmount;
    dayEntry.profit += orderNetProductRev - orderCost;
    dayEntry.orderCount += 1;
    dailyMap.set(o.orderDate, dayEntry);
  }

  for (const e of expenses) {
    const dayEntry = dailyMap.get(e.date) ?? {
      sales: 0,
      profit: 0,
      expenses: 0,
      orderCount: 0,
    };
    dayEntry.expenses += e.amount;
    dailyMap.set(e.date, dayEntry);
  }

  const continuousDates = buildContinuousDates(fromDate, toDate);
  const seriesDates =
    continuousDates.length > 0
      ? continuousDates
      : [...dailyMap.keys()].sort((a, b) => a.localeCompare(b));

  const dailySeries = seriesDates.map((date) => {
    const d = dailyMap.get(date);
    return {
      date,
      sales: d?.sales ?? 0,
      profit: d?.profit ?? 0,
      expenses: d?.expenses ?? 0,
      orderCount: d?.orderCount ?? 0,
    };
  });

  const netProductRevenue = Math.max(0, grossProductSales - totalDiscount);
  const grossProfit = netProductRevenue - totalCogs;
  const grossMarginPct =
    netProductRevenue > 0
      ? Math.round((grossProfit / netProductRevenue) * 1000) / 10
      : 0;

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalWriteOffLoss = writeOffs.reduce(
    (s, adj) => s + Math.abs(adj.quantity) * adj.product.defaultCostPrice,
    0,
  );
  const netProfit = grossProfit - totalExpenses - totalWriteOffLoss;

  const channelMap = new Map<string, number>();
  for (const p of customerPayments) {
    channelMap.set(
      p.paymentMethod,
      (channelMap.get(p.paymentMethod) ?? 0) + p.amount,
    );
  }
  for (const o of orders) {
    if (o._count.payments === 0 && o.paidAmount > 0 && o.paymentMethod) {
      channelMap.set(
        o.paymentMethod,
        (channelMap.get(o.paymentMethod) ?? 0) + o.paidAmount,
      );
    }
  }

  const channels = PAYMENT_METHODS.map((pm) => ({
    method: pm.value,
    label: pm.shortLabel,
    badgeClass: pm.badgeClass,
    amount: channelMap.get(pm.value) ?? 0,
  }));

  const topProducts = [...productPerfMap.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const reportData: PnLReportData = {
    fromDate,
    toDate,
    todayISO,
    orderCount: orders.length,
    grossProductSales,
    totalDiscount,
    netProductRevenue,
    totalDeliveryFee,
    totalBilled,
    totalCollectedOnOrders,
    totalUnpaidDue,
    totalCogs,
    grossProfit,
    grossMarginPct,
    totalExpenses,
    totalWriteOffLoss,
    netProfit,
    channels,
    dailySeries,
    topProducts,
    expenseItems: expenses.slice(0, 15).map((e) => ({
      id: e.id,
      date: e.date,
      title: e.title,
      amount: e.amount,
      paymentMethod: e.paymentMethod,
    })),
  };

  return <ReportsClient report={reportData} />;
}