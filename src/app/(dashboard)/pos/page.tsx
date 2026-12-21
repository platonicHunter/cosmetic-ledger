import { redirect } from "next/navigation";
import { getCurrentUser, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import PosClient, { type PosProductItem } from "@/components/pos/PosClient";

export default async function PosPage() {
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
  if (user.role === "ADMIN") redirect("/");

  const [
    dbUser,
    products,
    categories,
    customers,
    stockInSums,
    adjustmentSums,
    soldSums,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        name: true,
        shopPhone: true,
        shopAddress: true,
        receiptFooter: true,
      },
    }),
    prisma.product.findMany({
      where: { userId: user.id, isArchived: false },
      orderBy: { name: "asc" },
      include: { category: { select: { id: true, name: true } } },
    }),
    prisma.productCategory.findMany({
      where: {
        isActive: true,
        OR: [{ userId: null }, { userId: user.id }],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.customer.findMany({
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

  const posProducts: PosProductItem[] = products.map((p) => ({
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
    currentStock:
      (inMap.get(p.id) ?? 0) +
      (adjMap.get(p.id) ?? 0) -
      (soldMap.get(p.id) ?? 0),
  }));

  return (
    <PosClient
      products={posProducts}
      categories={categories}
      customers={customers}
      shopInfo={{
        shopName: dbUser?.name ?? user.name,
        shopPhone: dbUser?.shopPhone ?? null,
        shopAddress: dbUser?.shopAddress ?? null,
        receiptFooter: dbUser?.receiptFooter ?? null,
      }}
      todayISO={getTodayYangonISO()}
    />
  );
}
