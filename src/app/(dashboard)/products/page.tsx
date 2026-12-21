import { redirect } from "next/navigation";
import { getCurrentUser, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import ProductsClient, {
  type ProductRow,
  type StockMovementRow,
} from "@/components/products/ProductsClient";

export default async function ProductsPage() {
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
      orderBy: [{ isArchived: "asc" }, { name: "asc" }],
      include: { category: { select: { id: true, name: true } } },
    }),
    prisma.productCategory.findMany({
      where: {
        isActive: true,
        OR: [{ userId: null }, { userId: user.id }],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, userId: true },
    }),
    prisma.supplier.findMany({
      where: { userId: user.id, isArchived: false },
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true },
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

  const productRows: ProductRow[] = products.map((p) => {
    const currentStock =
      (inMap.get(p.id) ?? 0) +
      (adjMap.get(p.id) ?? 0) -
      (soldMap.get(p.id) ?? 0);
    return {
      id: p.id,
      name: p.name,
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      barcode: p.barcode,
      unit: p.unit || "pcs",
      defaultCostPrice: p.defaultCostPrice,
      defaultSellPrice: p.defaultSellPrice,
      wholesalePrice: p.wholesalePrice,
      wholesaleMinQty: p.wholesaleMinQty,
      expiryDate: p.expiryDate,
      minStock: p.minStock,
      isArchived: p.isArchived,
      currentStock,
      stockValue: Math.max(0, currentStock) * p.defaultCostPrice,
    };
  });

  const categoryOptions = categories.map((c) => ({
    id: c.id,
    name: c.name,
    isOwn: c.userId === user.id,
  }));

  const movements: StockMovementRow[] = [
    ...recentStockIns.map((si) => ({
      id: si.id,
      kind: "STOCK_IN" as const,
      date: si.date,
      createdAt: si.createdAt.toISOString(),
      productName: si.product.name,
      unit: si.product.unit || "pcs",
      quantity: si.quantity,
      unitCost: si.unitCost,
      totalCost: si.totalCost,
      reason: "STOCK_IN",
      supplierName: si.supplier.name,
      note: si.note,
    })),
    ...recentAdjustments.map((adj) => ({
      id: adj.id,
      kind: "ADJUSTMENT" as const,
      date: adj.date,
      createdAt: adj.createdAt.toISOString(),
      productName: adj.product.name,
      unit: adj.product.unit || "pcs",
      quantity: adj.quantity,
      unitCost: null,
      totalCost: null,
      reason: adj.reason,
      supplierName: null,
      note: adj.note,
    })),
  ]
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, 50);

  return (
    <ProductsClient
      products={productRows}
      categories={categoryOptions}
      suppliers={suppliers}
      movements={movements}
      todayISO={getTodayYangonISO()}
    />
  );
}
