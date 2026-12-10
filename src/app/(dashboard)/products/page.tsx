import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import ProductsClient, {
  type ProductRow,
  type StockMovementRow,
} from "@/components/products/ProductsClient";

export default async function ProductsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [
    products,
    categories,
    suppliers,
    stockInSums,
    adjustmentSums,
    soldSums,
    recentStockIns,
    recentAdjustments,
  ] = await Promise.all([
   prisma.product.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        _count: {
          select: {
            orderItems: { where: { order: { deletedAt: null } } },
            stockIns: { where: { deletedAt: null } },
            adjustments: {
              where: {
                deletedAt: null,
                reason: { not: "OPENING_STOCK" },
              },
            },
          },
        },
      },
    }),
    prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.supplier.findMany({
      where: { userId: user.id, isArchived: false },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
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
    prisma.stockIn.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 40,
      include: {
        product: { select: { name: true, unit: true } },
        supplier: { select: { name: true } },
      },
    }),
    prisma.stockAdjustment.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 40,
      include: {
        product: { select: { name: true, unit: true } },
      },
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

  const summaries: ProductSummary[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    unit: p.unit,
    categoryId: p.categoryId,
    categoryName: p.category?.name ?? null,
    defaultCostPrice: p.defaultCostPrice,
    defaultSellPrice: p.defaultSellPrice,
    minStock: p.minStock,
    isArchived: p.isArchived,
    createdAt: p.createdAt.toISOString(),
    currentStock:
      (inMap.get(p.id) ?? 0) +
      (adjMap.get(p.id) ?? 0) -
      (soldMap.get(p.id) ?? 0),
  }));

    const linkedCount =
      p._count.orderItems + p._count.stockIns + p._count.adjustments;

    return {
      id: p.id,
      name: p.name,
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      unit: p.unit || "pcs",
      defaultCostPrice: p.defaultCostPrice,
      defaultSellPrice: p.defaultSellPrice,
      minStock: p.minStock,
      isArchived: p.isArchived,
      currentStock,
      linkedCount,
    };
  });

  const movements: StockMovementRow[] = [
    ...recentStockIns.map((si) => ({
      id: si.id,
      kind: "STOCK_IN" as const,
      date: si.date,
      createdAt: si.createdAt.toISOString(),
      productName: si.product.name,
      unit: si.product.unit,
      quantity: si.quantity,
      reason: "STOCK_IN",
      supplierName: si.supplier.name,
      unitCost: si.unitCost,
      note: si.note,
    })),
    ...recentAdjustments.map((adj) => ({
      id: adj.id,
      kind: "ADJUSTMENT" as const,
      date: adj.date,
      createdAt: adj.createdAt.toISOString(),
      productName: adj.product.name,
      unit: adj.product.unit,
      quantity: adj.quantity,
      reason: adj.reason,
      supplierName: null,
      unitCost: null,
      note: adj.note,
    })),
  ].sort((a, b) =>
    a.date === b.date
      ? b.createdAt.localeCompare(a.createdAt)
      : b.date.localeCompare(a.date)
  );

  return (
    <ProductsClient
      products={productRows}
      categories={categories}
      suppliers={suppliers}
      movements={movements}
      todayISO={getTodayYangonISO()}
    />
  );
}
