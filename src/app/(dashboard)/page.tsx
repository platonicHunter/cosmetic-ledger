import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import { formatMMK, PAYMENT_METHODS } from "@/lib/constants";
import AdminAnnouncementBox from "@/components/admin/AdminAnnouncementBox";
import {
  Sparkles,
  Plus,
  ShoppingBag,
  Calendar,
  TrendingUp,
  Wallet,
  AlertTriangle,
  ArrowUpRight,
  Users,
  Truck,
  Tags,
  ShieldCheck,
} from "lucide-react";

export default async function DashboardHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // =========================================================
  // ADMIN OVERVIEW
  // =========================================================
 // =========================================================
  // ADMIN OVERVIEW
  // =========================================================
  if (user.role === "ADMIN") {
    const todayISO = getTodayYangonISO();
    const monthPrefix = todayISO.slice(0, 7);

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
      prisma.productCategory.count({ where: { isActive: true } }),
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
        take: 10,
      }),
    ]);

    const totalFee = managedUsers.reduce((s, u) => s + u.monthlyFee, 0);
    const totalPaid = managedUsers.reduce((s, u) => s + u.paidAmount, 0);
    const totalDue = Math.max(0, totalFee - totalPaid);

    const thisMonthSaasRevenue = subscriptionPayments
      .filter((p) => p.paidDate.startsWith(monthPrefix))
      .reduce((s, p) => s + p.amount, 0);

    const channelTotals = new Map<string, number>();
    for (const p of subscriptionPayments) {
      channelTotals.set(
        p.paymentMethod,
        (channelTotals.get(p.paymentMethod) ?? 0) + p.amount,
      );
    }

    // Expiring within 7 days or already expired
    const expiringShops = managedUsers.filter((u) => {
      if (!u.subscriptionEndsAt) return false;
      const diffDays = Math.round(
        (Date.parse(`${u.subscriptionEndsAt}T00:00:00Z`) -
          Date.parse(`${todayISO}T00:00:00Z`)) /
          86400000,
      );
      return diffDays <= 7;
    });

    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="rounded-3xl bg-gradient-to-r from-[#191D2E] via-[#22192E] to-[#2B1729] border border-[#323A57] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[#111420]/80 border border-rose-500/35 text-rose-300">
              <Sparkles className="w-3.5 h-3.5" />
              Admin Control Console
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome back, {user.name}
            </h1>
            <p className="text-sm text-slate-300">
              Manage shop user accounts, SaaS revenue analytics, and system
              audit logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/categories"
              className="px-4 py-2.5 text-xs font-semibold rounded-2xl bg-[#171B2B] hover:bg-[#1F253B] text-slate-100 border border-[#2C334D] inline-flex items-center gap-1.5 transition-all"
            >
              <Tags className="w-4 h-4 text-rose-400" />
              <span>Categories ({categoryCount})</span>
            </Link>
            <Link
              href="/admin/users"
              className="px-4 py-2.5 text-xs font-semibold rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 inline-flex items-center gap-1.5 transition-all"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Manage Users</span>
            </Link>
          </div>
        </div>

        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-75">
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
            <p className="text-xs text-slate-400">Active Shop Users</p>
            <p className="text-2xl font-bold text-white mt-1">
              {managedUsers.filter((u) => u.isActive).length}{" "}
              <span className="text-xs font-normal text-slate-400">
                / {managedUsers.length}
              </span>
            </p>
          </div>
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
            <p className="text-xs text-slate-400">This Month SaaS Revenue</p>
            <p className="font-mono text-xl font-bold text-sky-300 mt-1">
              {formatMMK(thisMonthSaasRevenue)}
            </p>
          </div>
          <div className="bg-[#171B2B] border border-emerald-500/35 rounded-2xl p-4">
            <p className="text-xs text-slate-400">All-Time Fee Collected</p>
            <p className="font-mono text-xl font-bold text-emerald-300 mt-1">
              {formatMMK(totalPaid)}
            </p>
          </div>
          <div className="bg-[#171B2B] border border-amber-500/40 rounded-2xl p-4">
            <p className="text-xs text-slate-400">Remaining Fee Due</p>
            <p className="font-mono text-xl font-bold text-amber-300 mt-1">
              {formatMMK(totalDue)}
            </p>
          </div>
        </div>

        {/* SaaS Revenue Breakdown & Expiring Soon */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fade-up delay-150">
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-white">
                SaaS Revenue by Payment Channel
              </h2>
              <span className="text-xs text-slate-400">
                {subscriptionPayments.length} receipts
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {PAYMENT_METHODS.map((pm) => {
                const amount = channelTotals.get(pm.value) ?? 0;
                return (
                  <div
                    key={pm.value}
                    className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] space-y-1.5"
                  >
                    <span
                      className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${pm.badgeClass}`}
                    >
                      {pm.shortLabel}
                    </span>
                    <p className="font-mono font-bold text-base text-white">
                      {formatMMK(amount)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-white inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Expiring Soon / Overdue ({expiringShops.length})</span>
              </h2>
              <Link
                href="/admin/users"
                className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
              >
                Renew <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {expiringShops.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#0F121D] border border-[#262C42] text-center">
                <p className="text-xs text-slate-400">
                  All active shops have more than 7 days remaining.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {expiringShops.slice(0, 5).map((shop) => {
                  const isOverdue =
                    shop.subscriptionEndsAt &&
                    shop.subscriptionEndsAt < todayISO;
                  return (
                    <div
                      key={shop.id}
                      className="px-4 py-3 rounded-2xl bg-[#0F121D] border border-[#262C42] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-sm text-white">
                          {shop.name}
                        </p>
                        <p className="text-xs font-mono text-slate-400">
                          @{shop.username}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                          isOverdue
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        }`}
                      >
                        {isOverdue ? "EXPIRED: " : "Exp: "}
                        {shop.subscriptionEndsAt}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Shop-Specific & Broadcast Announcement Box */}
        <AdminAnnouncementBox
          shops={managedUsers.map((u) => ({
            id: u.id,
            name: u.name,
            username: u.username,
          }))}
          activeAnnouncements={activeAnnouncements.map((a) => ({
            id: a.id,
            targetUserId: a.targetUserId,
            targetShopName: a.targetUser?.name ?? "All Shops",
            message: a.message,
            type: a.type,
          }))}
        />

        {/* Admin Audit Log */}
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-white">
              Admin Audit Log (Recent Activity)
            </h2>
            <span className="text-xs text-slate-400">Last 10 actions</span>
          </div>

          {recentAuditLogs.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">
              No admin actions logged yet.
            </p>
          ) : (
            <div className="space-y-2">
              {recentAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-4 py-2.5 rounded-2xl bg-[#0F121D] border border-[#262C42] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/35 text-[10px]">
                      {log.action}
                    </span>
                    {log.targetName && (
                      <span className="font-semibold text-slate-200">
                        {log.targetName}
                      </span>
                    )}
                    {log.detail && (
                      <span className="text-slate-400">— {log.detail}</span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">
                    {log.createdAt.toLocaleString("en-GB", {
                      timeZone: "Asia/Yangon",
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================
  // USER WORKSPACE DASHBOARD
  // =========================================================
  const todayISO = getTodayYangonISO();
  const monthPrefix = todayISO.slice(0, 7);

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

  // Today metrics (Net of Sales Returns)
  const todayOrders = monthOrders.filter((o) => o.orderDate === todayISO);
  const todaySales = todayOrders.reduce((s, o) => s + o.totalAmount, 0);
  const todayPaid = todayOrders.reduce((s, o) => s + o.paidAmount, 0);
  const todayUnpaid = todayOrders.reduce(
    (s, o) => s + Math.max(0, o.totalAmount - o.paidAmount),
    0
  );
  const todayNetProductRev = todayOrders.reduce(
    (s, o) => s + Math.max(0, o.subtotal - o.discount),
    0
  );
  const todayCost = todayOrders.reduce(
    (s, o) =>
      s +
      o.items.reduce(
        (isum, it) =>
          isum + it.unitCost * Math.max(0, it.quantity - it.returnedQty),
        0
      ),
    0
  );
  const todayProfit = todayNetProductRev - todayCost;

  // Monthly metrics (Net of Sales Returns)
  const monthRevenue = monthOrders.reduce((s, o) => s + o.totalAmount, 0);
  const monthPaid = monthOrders.reduce((s, o) => s + o.paidAmount, 0);
  const monthUnpaid = monthOrders.reduce(
    (s, o) => s + Math.max(0, o.totalAmount - o.paidAmount),
    0
  );
  const monthNetProductRev = monthOrders.reduce(
    (s, o) => s + Math.max(0, o.subtotal - o.discount),
    0
  );
  const monthCost = monthOrders.reduce(
    (s, o) =>
      s +
      o.items.reduce(
        (isum, it) =>
          isum + it.unitCost * Math.max(0, it.quantity - it.returnedQty),
        0
      ),
    0
  );
  const monthGrossProfit = monthNetProductRev - monthCost;
  const monthExpenseTotal = monthExpenses._sum.amount ?? 0;
  const monthWriteOffLoss = monthWriteOffs.reduce(
    (s, adj) => s + Math.abs(adj.quantity) * adj.product.defaultCostPrice,
    0
  );
  const monthNetProfit =
    monthGrossProfit - monthExpenseTotal - monthWriteOffLoss;

  // Channel collection totals
  const channelMap = new Map<string, number>();
  for (const p of monthPayments) {
    channelMap.set(
      p.paymentMethod,
      (channelMap.get(p.paymentMethod) ?? 0) + p.amount
    );
  }
  for (const o of monthOrders) {
    if (o._count.payments === 0 && o.paidAmount > 0 && o.paymentMethod) {
      channelMap.set(
        o.paymentMethod,
        (channelMap.get(o.paymentMethod) ?? 0) + o.paidAmount
      );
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
        o.paidAmount > 0
    )
    .reduce((s, o) => s + o.paidAmount, 0);
  const custLoggedPaid = allCustomerPayments
    .filter((p) => activeCustomerIds.has(p.customerId))
    .reduce((s, p) => s + (p._sum.amount ?? 0), 0);
  const totalCustomerReceivable = Math.max(
    0,
    custOpening + custOrdered - (custLegacyPaid + custLoggedPaid)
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
    stockInSums.map((s) => [s.productId, s._sum.quantity ?? 0])
  );
  const adjMap = new Map(
    adjustmentSums.map((a) => [a.productId, a._sum.quantity ?? 0])
  );
  const soldMap = new Map(
    soldSums.map((o) => [o.productId, o._sum.quantity ?? 0])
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
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#191D2E] via-[#22192E] to-[#2B1729] border border-[#323A57] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[#111420]/80 border border-rose-500/35 text-rose-300">
            <Sparkles className="w-3.5 h-3.5" />
            User Workspace • {monthPrefix}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-slate-300">
            Live sales revenue, collected vs credit dues, and net profit
            summary.
          </p>
        </div>

        <Link
          href="/sales"
          className="px-5 py-3 text-sm font-semibold rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 shadow-lg shadow-rose-950/60 inline-flex items-center gap-2 self-start sm:self-auto transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Record Sale</span>
        </Link>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Today&apos;s Sales ({todayOrders.length})</span>
            <ShoppingBag className="w-4 h-4 text-rose-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-white">
            {formatMMK(todaySales)}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
            <span className="text-emerald-400">
              Paid: {formatMMK(todayPaid)}
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-amber-300">
              Due: {formatMMK(todayUnpaid)}
            </span>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monthly Revenue</span>
            <Calendar className="w-4 h-4 text-sky-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-white">
            {formatMMK(monthRevenue)}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
            <span className="text-emerald-400">
              Paid: {formatMMK(monthPaid)}
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-amber-300">
              Unpaid: {formatMMK(monthUnpaid)}
            </span>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Gross Profit</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p
            className={`font-mono text-2xl font-bold ${
              monthGrossProfit >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {formatMMK(monthGrossProfit)}
          </p>
          <p className="text-[11px] font-mono text-slate-400">
            Today: {todayProfit >= 0 ? "+" : ""}
            {formatMMK(todayProfit)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-emerald-500/45 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-emerald-300">
            <span>Net Profit</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <p
            className={`font-mono text-2xl font-bold ${
              monthNetProfit >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {monthNetProfit >= 0 ? "+" : ""}
            {formatMMK(monthNetProfit)}
          </p>
          <p className="text-[11px] font-mono text-slate-400">
            Exp: -{formatMMK(monthExpenseTotal)} • Loss: -
            {formatMMK(monthWriteOffLoss)}
          </p>
        </div>
      </div>

      {/* Receivable & Payable Quick Ledger Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 animate-fade-up delay-150">
        <Link
          href="/customers"
          className="bg-[#171B2B] hover:bg-[#1C2134] border border-amber-500/40 rounded-2xl p-4 flex items-center justify-between transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">
                Customer Receivable (ရရန်ကျန်ငွေ)
              </p>
              <p className="font-mono text-lg font-bold text-amber-300 mt-0.5">
                {formatMMK(totalCustomerReceivable)}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1">
            Customers <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          href="/suppliers"
          className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/45 rounded-2xl p-4 flex items-center justify-between transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">
                Supplier Payable (ပေးရန်ကျန်ငွေ)
              </p>
              <p className="font-mono text-lg font-bold text-rose-300 mt-0.5">
                {formatMMK(totalSupplierPayable)}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-rose-300 inline-flex items-center gap-1">
            Suppliers <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </div>

      {/* Bottom Two-Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fade-up delay-225">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-white">
              Monthly Collections &amp; Credit
            </h2>
            <Link
              href="/cashbook"
              className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
            >
              Cashbook <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {PAYMENT_METHODS.map((pm) => {
              const collected = channelMap.get(pm.value) ?? 0;
              return (
                <div
                  key={pm.value}
                  className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] space-y-1.5"
                >
                  <span
                    className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${pm.badgeClass}`}
                  >
                    {pm.shortLabel}
                  </span>
                  <p className="font-mono font-bold text-base text-white">
                    {formatMMK(collected)}
                  </p>
                </div>
              );
            })}

            <div className="col-span-2 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex items-center justify-between">
              <div>
                <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  Unpaid (Credit Due)
                </span>
                <p className="text-[11px] text-slate-400 mt-1">
                  Remaining unpaid balance from this month&apos;s sales
                </p>
              </div>
              <p className="font-mono font-bold text-lg text-amber-300">
                {formatMMK(monthUnpaid)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-white inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Low Stock Watch ({lowStockProducts.length})</span>
            </h2>
            <Link
              href="/products"
              className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
            >
              Inventory <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#0F121D] border border-[#262C42] text-center">
              <p className="text-xs text-slate-400">
                All products are stocked above their minimum threshold.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {lowStockProducts.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-3 rounded-2xl bg-[#0F121D] border border-[#262C42] flex items-center justify-between gap-3"
                >
                  <span className="font-semibold text-sm text-slate-100 truncate">
                    {p.name}
                  </span>
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
                      p.stock <= 0
                        ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                        : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                    }`}
                  >
                    {p.stock} {p.unit} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}