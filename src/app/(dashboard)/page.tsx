import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import DashboardClient from "@/components/dashboard/DashboardClient";

export default async function DashboardHomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/api/auth/clear-session");

  const todayISO = getTodayYangonISO();
  const isLocked =
    !user.isActive ||
    (user.role === "USER" &&
      Boolean(user.subscriptionEndsAt && user.subscriptionEndsAt < todayISO));
  if (isLocked) return null;

  const monthPrefix = todayISO.slice(0, 7);

  // =========================================================
  // ADMIN OVERVIEW
  // =========================================================
  if (user.role === "ADMIN") {
    const [
      managedUsers,
      categoryCount,
      activeAnnouncements,
      subscriptionPayments,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.findMany({
        where: { role: "USER" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.productCategory.count({
        where: { isActive: true, userId: null },
      }),
      prisma.systemAnnouncement.findMany({
        where: { isActive: true },
        orderBy: { updatedAt: "desc" },
        include: { targetUser: { select: { name: true } } },
      }),
      prisma.subscriptionPayment.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.adminAuditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
    ]);

    const totalFee = managedUsers.reduce((s, u) => s + u.monthlyFee, 0);
    const totalPaid = managedUsers.reduce((s, u) => s + u.paidAmount, 0);
    const totalDue = Math.max(0, totalFee - totalPaid);

    const thisMonthSaasRevenue = subscriptionPayments
      .filter((p) => p.paidDate.startsWith(monthPrefix))
      .reduce((s, p) => s + p.amount, 0);

    const channelTotals: Record<string, number> = {};
    for (const p of subscriptionPayments) {
      channelTotals[p.paymentMethod] =
        (channelTotals[p.paymentMethod] ?? 0) + p.amount;
    }

    const expiringShops = managedUsers
      .filter((u) => {
        if (!u.subscriptionEndsAt) return false;
        const diffDays = Math.round(
          (Date.parse(`${u.subscriptionEndsAt}T00:00:00Z`) -
            Date.parse(`${todayISO}T00:00:00Z`)) /
            86400000,
        );
        return diffDays <= 7;
      })
      .map((u) => ({
        id: u.id,
        name: u.name,
        username: u.username,
        subscriptionEndsAt: u.subscriptionEndsAt!,
      }));

    return (
      <DashboardClient
        role="ADMIN"
        adminData={{
          userName: user.name,
          todayISO,
          activeShopsCount: managedUsers.filter((u) => u.isActive).length,
          totalShopsCount: managedUsers.length,
          categoryCount,
          thisMonthSaasRevenue,
          totalPaid,
          totalDue,
          receiptCount: subscriptionPayments.length,
          channelTotals,
          expiringShops,
          shops: managedUsers.map((u) => ({
            id: u.id,
            name: u.name,
            username: u.username,
          })),
          activeAnnouncements: activeAnnouncements.map((a) => ({
            id: a.id,
            targetUserId: a.targetUserId,
            targetShopName: a.targetUser?.name ?? null,
            message: a.message,
            type: a.type,
          })),
          recentAuditLogs: recentAuditLogs.map((l) => ({
            id: l.id,
            action: l.action,
            target: l.targetName ?? "",
            detail: l.detail,
            createdAt: l.createdAt.toISOString(),
          })),
        }}
      />
    );
  }

  // =========================================================
  // USER WORKSPACE DASHBOARD
  // =========================================================
  const [
    monthOrders,
    monthPayments,
    monthExpenses,
    monthWriteOffs,
    products,
    stockInSums,
    adjustmentSums,
    soldSums,
    customers,
    allOrdersForDue,
    allCustomerPayments,
    suppliers,
    allStockInsForDue,
    allSupplierPayments,
  ] = await Promise.all([
    prisma.order.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        orderDate: { startsWith: monthPrefix },
      },
      include: {
        items: { select: { quantity: true, returnedQty: true, unitCost: true } },
        _count: { select: { payments: { where: { deletedAt: null } } } },
      },
    }),
    prisma.customerPayment.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        date: { startsWith: monthPrefix },
      },
      select: { amount: true, paymentMethod: true },
    }),
    prisma.expense.aggregate({
      where: {
        userId: user.id,
        deletedAt: null,
        date: { startsWith: monthPrefix },
      },
      _sum: { amount: true },
    }),
    prisma.stockAdjustment.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        date: { startsWith: monthPrefix },
        reason: { in: ["DAMAGED", "EXPIRED"] },
      },
      include: {
        product: { select: { defaultCostPrice: true } },
      },
    }),
    prisma.product.findMany({
      where: { userId: user.id, isArchived: false },
      select: { id: true, name: true, unit: true, minStock: true },
    }),
    prisma.stockIn.groupBy({
      by: ["productId"],
      where: { userId: user.id, deletedAt: null },
      _sum: { quantity: true },
    }),
    prisma.stockAdjustment.groupBy({
      by: ["productId"],
      where: { userId: user.id, deletedAt: null },
      _sum: { quantity: true },
    }),
    prisma.orderItem.groupBy({
      by: ["productId"],
      where: { order: { userId: user.id, deletedAt: null } },
      _sum: { quantity: true },
    }),
    prisma.customer.findMany({
      where: { userId: user.id, isArchived: false },
      select: { id: true, openingBalance: true },
    }),
    prisma.order.findMany({
      where: { userId: user.id, deletedAt: null },
      select: {
        customerId: true,
        totalAmount: true,
        paidAmount: true,
        _count: { select: { payments: { where: { deletedAt: null } } } },
      },
    }),
    prisma.customerPayment.groupBy({
      by: ["customerId"],
      where: { userId: user.id, deletedAt: null },
      _sum: { amount: true },
    }),
    prisma.supplier.findMany({
      where: { userId: user.id, isArchived: false },
      select: { id: true, openingBalance: true },
    }),
    prisma.stockIn.groupBy({
      by: ["supplierId"],
      where: { userId: user.id, deletedAt: null },
      _sum: { totalCost: true },
    }),
    prisma.supplierPayment.groupBy({
      by: ["supplierId"],
      where: { userId: user.id, deletedAt: null },
      _sum: { amount: true },
    }),
  ]);

  // Today metrics
  const todayOrders = monthOrders.filter((o) => o.orderDate === todayISO);
  const todaySales = todayOrders.reduce((s, o) => s + o.totalAmount, 0);
  const todayPaid = todayOrders.reduce((s, o) => s + o.paidAmount, 0);
  const todayUnpaid = todayOrders.reduce(
    (s, o) => s + Math.max(0, o.totalAmount - o.paidAmount),
    0,
  );
  const todayNetProductRev = todayOrders.reduce(
    (s, o) => s + Math.max(0, o.subtotal - o.discount),
    0,
  );
  const todayCost = todayOrders.reduce(
    (s, o) =>
      s +
      o.items.reduce(
        (isum, it) =>
          isum + it.unitCost * Math.max(0, it.quantity - it.returnedQty),
        0,
      ),
    0,
  );
  const todayProfit = todayNetProductRev - todayCost;

  // Monthly metrics
  const monthRevenue = monthOrders.reduce((s, o) => s + o.totalAmount, 0);
  const monthPaid = monthOrders.reduce((s, o) => s + o.paidAmount, 0);
  const monthUnpaid = monthOrders.reduce(
    (s, o) => s + Math.max(0, o.totalAmount - o.paidAmount),
    0,
  );
  const monthNetProductRev = monthOrders.reduce(
    (s, o) => s + Math.max(0, o.subtotal - o.discount),
    0,
  );
  const monthCost = monthOrders.reduce(
    (s, o) =>
      s +
      o.items.reduce(
        (isum, it) =>
          isum + it.unitCost * Math.max(0, it.quantity - it.returnedQty),
        0,
      ),
    0,
  );
  const monthGrossProfit = monthNetProductRev - monthCost;
  const monthExpenseTotal = monthExpenses._sum.amount ?? 0;
  const monthWriteOffLoss = monthWriteOffs.reduce(
    (s, adj) => s + Math.abs(adj.quantity) * adj.product.defaultCostPrice,
    0,
  );
  const monthNetProfit =
    monthGrossProfit - monthExpenseTotal - monthWriteOffLoss;

  // Channel collection totals
  const channelCollections: Record<string, number> = {};
  for (const p of monthPayments) {
    channelCollections[p.paymentMethod] =
      (channelCollections[p.paymentMethod] ?? 0) + p.amount;
  }
  for (const o of monthOrders) {
    if (o._count.payments === 0 && o.paidAmount > 0 && o.paymentMethod) {
      channelCollections[o.paymentMethod] =
        (channelCollections[o.paymentMethod] ?? 0) + o.paidAmount;
    }
  }

  // All-time Customer Receivable Due
  const activeCustomerIds = new Set(customers.map((c) => c.id));
  const custOpening = customers.reduce((s, c) => s + c.openingBalance, 0);
  const custOrdered = allOrdersForDue
    .filter((o) => activeCustomerIds.has(o.customerId))
    .reduce((s, o) => s + o.totalAmount, 0);
  const custLegacyPaid = allOrdersForDue
    .filter(
      (o) =>
        activeCustomerIds.has(o.customerId) &&
        o._count.payments === 0 &&
        o.paidAmount > 0,
    )
    .reduce((s, o) => s + o.paidAmount, 0);
  const custLoggedPaid = allCustomerPayments
    .filter((p) => activeCustomerIds.has(p.customerId))
    .reduce((s, p) => s + (p._sum.amount ?? 0), 0);
  const totalCustomerReceivable = Math.max(
    0,
    custOpening + custOrdered - (custLegacyPaid + custLoggedPaid),
  );

  // All-time Supplier Payable Due
  const activeSupplierIds = new Set(suppliers.map((s) => s.id));
  const supOpening = suppliers.reduce((s, sup) => s + sup.openingBalance, 0);
  const supPurchased = allStockInsForDue
    .filter((si) => activeSupplierIds.has(si.supplierId))
    .reduce((s, si) => s + (si._sum.totalCost ?? 0), 0);
  const supPaid = allSupplierPayments
    .filter((sp) => activeSupplierIds.has(sp.supplierId))
    .reduce((s, sp) => s + (sp._sum.amount ?? 0), 0);
  const totalSupplierPayable = Math.max(0, supOpening + supPurchased - supPaid);

  // Low stock calculation
  const inMap = new Map(
    stockInSums.map((s) => [s.productId, s._sum.quantity ?? 0]),
  );
  const adjMap = new Map(
    adjustmentSums.map((a) => [a.productId, a._sum.quantity ?? 0]),
  );
  const soldMap = new Map(
    soldSums.map((o) => [o.productId, o._sum.quantity ?? 0]),
  );

  const lowStockProducts = products
    .map((p) => ({
      id: p.id,
      name: p.name,
      unit: p.unit || "pcs",
      minStock: p.minStock,
      stock:
        (inMap.get(p.id) ?? 0) +
        (adjMap.get(p.id) ?? 0) -
        (soldMap.get(p.id) ?? 0),
    }))
    .filter((p) => p.stock <= p.minStock)
    .sort((a, b) => a.stock - b.stock);

  return (
    <DashboardClient
      role="USER"
      userData={{
        userName: user.name,
        monthPrefix,
        todayOrderCount: todayOrders.length,
        todaySales,
        todayPaid,
        todayUnpaid,
        todayProfit,
        monthRevenue,
        monthPaid,
        monthUnpaid,
        monthGrossProfit,
        monthExpenseTotal,
        monthWriteOffLoss,
        monthNetProfit,
        channelCollections,
        totalCustomerReceivable,
        totalSupplierPayable,
        lowStockProducts,
      }}
    />
  );
}