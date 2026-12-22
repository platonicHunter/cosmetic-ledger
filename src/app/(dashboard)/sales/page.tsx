import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import SalesClient, {
  type SaleOrderRow,
  type SellableProduct,
} from "@/components/sales/SalesClient";
import type { VoidedSaleOrderRow } from "@/components/sales/types";

export default async function SalesPage() {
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
    dbUser,
    orders,
    voidedOrdersRaw,
    products,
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
    prisma.order.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ orderDate: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        customer: { select: { id: true, name: true } },
        items: {
          include: { product: { select: { name: true, unit: true } } },
        },
      },
    }),
    prisma.order.findMany({
      where: { userId: user.id, deletedAt: { not: null } },
      orderBy: [{ deletedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        customer: { select: { id: true, name: true } },
        items: {
          include: { product: { select: { name: true, unit: true } } },
        },
      },
    }),
    prisma.product.findMany({
      where: { userId: user.id, isArchived: false },
      orderBy: { name: "asc" },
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

  const sellableProducts: SellableProduct[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    unit: p.unit || "pcs",
    defaultCostPrice: p.defaultCostPrice,
    defaultSellPrice: p.defaultSellPrice,
    currentStock:
      (inMap.get(p.id) ?? 0) +
      (adjMap.get(p.id) ?? 0) -
      (soldMap.get(p.id) ?? 0),
  }));

  const saleRows: SaleOrderRow[] = orders.map((o) => {
    const totalCost = o.items.reduce(
      (sum, it) =>
        sum + it.unitCost * Math.max(0, it.quantity - it.returnedQty),
      0,
    );
    const netProductRevenue = Math.max(0, o.subtotal - o.discount);
    return {
      id: o.id,
      orderDate: o.orderDate,
      customerId: o.customer.id,
      customerName: o.customer.name,
      subtotal: o.subtotal,
      discount: o.discount,
      deliveryFee: o.deliveryFee,
      totalAmount: o.totalAmount,
      paidAmount: o.paidAmount,
      status: o.status,
      totalCost,
      profit: netProductRevenue - totalCost,
      paymentMethod: o.paymentMethod,
      note: o.note,
      items: o.items.map((it) => {
        const netQty = Math.max(0, it.quantity - it.returnedQty);
        return {
          id: it.id,
          productId: it.productId,
          productName: it.product.name,
          unit: it.product.unit || "pcs",
          quantity: it.quantity,
          returnedQty: it.returnedQty,
          unitCost: it.unitCost,
          unitPrice: it.unitPrice,
          total: netQty * it.unitPrice,
        };
      }),
    };
  });

  const voidedOrders: VoidedSaleOrderRow[] = voidedOrdersRaw.map((o) => ({
    id: o.id,
    orderDate: o.orderDate,
    deletedAt: (o.deletedAt ?? o.createdAt).toISOString(),
    voidReason: o.voidReason ?? null,
    customerId: o.customer.id,
    customerName: o.customer.name,
    subtotal: o.subtotal,
    discount: o.discount,
    deliveryFee: o.deliveryFee,
    totalAmount: o.totalAmount,
    paidAmount: o.paidAmount,
    status: o.status,
    paymentMethod: o.paymentMethod,
    note: o.note,
    items: o.items.map((it) => {
      const netQty = Math.max(0, it.quantity - it.returnedQty);
      return {
        id: it.id,
        productId: it.productId,
        productName: it.product.name,
        unit: it.product.unit || "pcs",
        quantity: it.quantity,
        returnedQty: it.returnedQty,
        unitPrice: it.unitPrice,
        total: netQty * it.unitPrice,
      };
    }),
  }));

  return (
    <SalesClient
      orders={saleRows}
      voidedOrders={voidedOrders}
      products={sellableProducts}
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