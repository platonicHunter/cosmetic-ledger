import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO, getCurrentMonthYangonISO } from "@/lib/date";
import { formatMMK, PAYMENT_METHODS } from "@/lib/constants";
import {
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
  ShoppingBag,
  Package,
  TrendingUp,
  Wallet,
  AlertTriangle,
  Plus,
  Users,
  CheckCircle2,
  Tags,
} from "lucide-react";

export default async function DashboardHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // ADMIN VIEW: User control + Collected / Due amounts only
  if (user.role === "ADMIN") {
    const [managedUsers, activeCategoriesCount] = await Promise.all([
      prisma.user.findMany({
        where: { role: "USER" },
        select: {
          id: true,
          name: true,
          username: true,
          isActive: true,
          monthlyFee: true,
          paidAmount: true,
          billingNote: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.productCategory.count({ where: { isActive: true } }),
    ]);

    const totalFee = managedUsers.reduce((s, u) => s + u.monthlyFee, 0);
    const totalCollected = managedUsers.reduce((s, u) => s + u.paidAmount, 0);
    const totalDue = managedUsers.reduce(
      (s, u) => s + Math.max(0, u.monthlyFee - u.paidAmount),
      0
    );

    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#191D2E] via-[#1C1628] to-[#261423] border border-[#323A58] p-6 sm:p-8 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6)] animate-fade-up">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10131F]/80 border border-rose-500/35 text-xs font-semibold text-rose-300">
                <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                <span>Admin Overview</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Welcome back, {user.name}
              </h1>
              <p className="text-sm text-slate-300 max-w-xl">
                Manage user accounts, collected fees, remaining balances, and
                product categories.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/admin/categories"
                className="inline-flex items-center gap-2 px-4 py-3 bg-[#171B2B] hover:bg-[#22283E] text-slate-100 text-sm font-semibold rounded-2xl border border-[#323B59] transition-all"
              >
                <Tags className="w-4 h-4 text-rose-400" />
                <span>Categories ({activeCategoriesCount})</span>
              </Link>
              <Link
                href="/admin/users"
                className="inline-flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-sm font-semibold rounded-2xl border border-rose-400/35 shadow-lg shadow-rose-950/60 transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Users &amp; Billing</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-fade-up delay-75">
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Users</span>
              <Users className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="font-mono text-2xl font-bold text-white">
              {managedUsers.length}
            </p>
            <p className="text-xs text-slate-400">
              Billed Total: <span className="font-mono">{formatMMK(totalFee)}</span>
            </p>
          </div>

          <div className="bg-[#171B2B] border border-emerald-500/40 rounded-3xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-emerald-300">
              <span>Amount Received</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="font-mono text-2xl font-bold text-emerald-400">
              {formatMMK(totalCollected)}
            </p>
            <p className="text-xs text-slate-400">Paid by users</p>
          </div>

          <div className="bg-[#171B2B] border border-amber-500/40 rounded-3xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-amber-300">
              <span>Remaining Due</span>
              <Wallet className="w-4 h-4 text-amber-400" />
            </div>
            <p className="font-mono text-2xl font-bold text-amber-300">
              {formatMMK(totalDue)}
            </p>
            <p className="text-xs text-slate-400">Pending collection</p>
          </div>
        </div>
      </div>
    );
  }

  // USER VIEW: Personal Shop Ledger & Profit
  const todayISO = getTodayYangonISO();
  const monthISO = getCurrentMonthYangonISO();

  const [
    monthOrders,
    monthExpenses,
    products,
    stockInSums,
    adjustmentSums,
    soldSums,
  ] = await Promise.all([
    prisma.order.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        orderDate: { startsWith: monthISO },
      },
      include: {
        items: { select: { quantity: true, unitCost: true } },
      },
    }),
    prisma.expense.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        date: { startsWith: monthISO },
      },
      select: { amount: true },
    }),
    prisma.product.findMany({
      where: { userId: user.id, isArchived: false },
      select: { id: true, name: true, minStock: true },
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
  ]);

  const todayOrders = monthOrders.filter((o) => o.orderDate === todayISO);
  const todaySales = todayOrders.reduce((s, o) => s + o.totalAmount, 0);
  const todayCost = todayOrders.reduce(
    (s, o) =>
      s + o.items.reduce((sum, it) => sum + it.unitCost * it.quantity, 0),
    0
  );
  const todayProfit = todaySales - todayCost;

  const monthSales = monthOrders.reduce((s, o) => s + o.totalAmount, 0);
  const monthCost = monthOrders.reduce(
    (s, o) =>
      s + o.items.reduce((sum, it) => sum + it.unitCost * it.quantity, 0),
    0
  );
  const monthGrossProfit = monthSales - monthCost;
  const totalMonthExpenses = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const monthNetProfit = monthGrossProfit - totalMonthExpenses;

  const channelTotals = PAYMENT_METHODS.map((pm) => ({
    ...pm,
    total: monthOrders
      .filter((o) => o.paymentMethod === pm.value)
      .reduce((s, o) => s + o.totalAmount, 0),
  }));

  const inMap = new Map(stockInSums.map((s) => [s.productId, s._sum.quantity ?? 0]));
  const adjMap = new Map(
    adjustmentSums.map((a) => [a.productId, a._sum.quantity ?? 0])
  );
  const soldMap = new Map(soldSums.map((o) => [o.productId, o._sum.quantity ?? 0]));

  const lowStockProducts = products
    .map((p) => ({
      ...p,
      stock:
        (inMap.get(p.id) ?? 0) + (adjMap.get(p.id) ?? 0) - (soldMap.get(p.id) ?? 0),
    }))
    .filter((p) => p.stock <= p.minStock);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#191D2E] via-[#1C1628] to-[#261423] border border-[#323A58] p-6 sm:p-8 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6)] animate-fade-up">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-rose-500/20 blur-3xl" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10131F]/80 border border-rose-500/35 text-xs font-semibold text-rose-300">
              <Sparkles className="w-3.5 h-3.5 text-rose-400" />
              <span>User Workspace • {monthISO}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome back, {user.name}
            </h1>
            <p className="text-sm text-slate-300 max-w-xl">
              Live sales revenue, product cost margins, and net profit summary
              for your ledger.
            </p>
          </div>

          <Link
            href="/sales"
            className="inline-flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-sm font-semibold rounded-2xl border border-rose-400/35 shadow-lg shadow-rose-950/60 transition-all shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Record Sale</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Today&apos;s Sales</span>
            <ShoppingBag className="w-4 h-4 text-rose-400" />
          </div>
          <p className="font-mono text-lg sm:text-xl font-bold text-white">
            {formatMMK(todaySales)}
          </p>
          <p className="font-mono text-xs text-emerald-400">
            +{formatMMK(todayProfit)} profit ({todayOrders.length} orders)
          </p>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monthly Revenue</span>
            <Wallet className="w-4 h-4 text-sky-400" />
          </div>
          <p className="font-mono text-lg sm:text-xl font-bold text-white">
            {formatMMK(monthSales)}
          </p>
          <p className="font-mono text-xs text-slate-400">
            Cost: {formatMMK(monthCost)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Gross Profit</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-mono text-lg sm:text-xl font-bold text-emerald-400">
            {formatMMK(monthGrossProfit)}
          </p>
          <p className="font-mono text-xs text-rose-300">
            Expenses: -{formatMMK(totalMonthExpenses)}
          </p>
        </div>

        <div className="bg-[#171B2B] border border-emerald-500/45 rounded-3xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
            <span>Net Profit</span>
            <Sparkles className="w-4 h-4 text-emerald-400" />
          </div>
          <p
            className={`font-mono text-lg sm:text-xl font-bold ${
              monthNetProfit >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {monthNetProfit >= 0 ? "+" : ""}
            {formatMMK(monthNetProfit)}
          </p>
          <p className="text-[11px] text-slate-400">After operating expenses</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fade-up delay-150">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-white">
              Monthly Sales by Channel
            </h2>
            <Link
              href="/sales"
              className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
            >
              <span>All Sales</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {channelTotals.map((ch) => (
              <div
                key={ch.value}
                className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] space-y-1"
              >
                <span
                  className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md border ${ch.badgeClass}`}
                >
                  {ch.label}
                </span>
                <p className="font-mono font-bold text-sm sm:text-base text-slate-100 pt-1">
                  {formatMMK(ch.total)}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <h2 className="font-bold text-base text-white">
                Low Stock Watch ({lowStockProducts.length})
              </h2>
            </div>
            <Link
              href="/products"
              className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
            >
              <span>Inventory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#0F121D] border border-[#262C42] text-center space-y-1.5">
              <Package className="w-6 h-6 text-emerald-400 mx-auto" />
              <p className="text-xs text-slate-300 font-medium">
                All products have healthy stock levels.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="px-3.5 py-2.5 rounded-2xl bg-[#0F121D] border border-amber-500/30 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-slate-100 truncate">
                    {p.name}
                  </span>
                  <span className="font-mono font-bold text-amber-300 shrink-0">
                    {p.stock} left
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