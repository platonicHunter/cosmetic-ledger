import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import CustomerDetailClient from "@/components/customers/CustomerDetailClient";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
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

  const { id } = await params;

  const [customer, voidedOrdersRaw] = await Promise.all([
    prisma.customer.findFirst({
      where: { id, userId: user.id },
      include: {
        orders: {
          where: { deletedAt: null },
          orderBy: [{ orderDate: "desc" }, { createdAt: "desc" }],
          include: {
            items: {
              include: { product: { select: { name: true } } },
            },
            _count: { select: { payments: { where: { deletedAt: null } } } },
          },
        },
        payments: {
          where: { deletedAt: null },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        },
      },
    }),
    prisma.order.findMany({
      where: { userId: user.id, customerId: id, deletedAt: { not: null } },
      orderBy: [{ deletedAt: "desc" }, { createdAt: "desc" }],
      take: 50,
      include: {
        items: {
          include: { product: { select: { name: true } } },
        },
      },
    }),
  ]);

  if (!customer) notFound();

  return (
    <CustomerDetailClient
      customer={{
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        openingBalance: customer.openingBalance,
        note: customer.note,
      }}
      orders={customer.orders.map((o) => ({
        id: o.id,
        date: o.orderDate,
        createdAt: o.createdAt.toISOString(),
        totalAmount: o.totalAmount,
        paidAmount: o.paidAmount,
        status: o.status,
        note: o.note,
        hasLinkedPayments: o._count.payments > 0,
        itemsSummary: o.items
          .map((it) => {
            const netQty = Math.max(0, it.quantity - it.returnedQty);
            return it.returnedQty > 0
              ? `${it.product.name} ×${netQty} (-${it.returnedQty})`
              : `${it.product.name} ×${netQty}`;
          })
          .join(", "),
      }))}
      voidedOrders={voidedOrdersRaw.map((o) => ({
        id: o.id,
        date: o.orderDate,
        deletedAt: (o.deletedAt ?? o.createdAt).toISOString(),
        voidReason: o.voidReason ?? null,
        totalAmount: o.totalAmount,
        paidAmount: o.paidAmount,
        itemsSummary: o.items
          .map((it) => {
            const netQty = Math.max(0, it.quantity - it.returnedQty);
            return it.returnedQty > 0
              ? `${it.product.name} ×${netQty} (-${it.returnedQty})`
              : `${it.product.name} ×${netQty}`;
          })
          .join(", "),
      }))}
      payments={customer.payments.map((p) => ({
        id: p.id,
        date: p.date,
        createdAt: p.createdAt.toISOString(),
        amount: p.amount,
        paymentMethod: p.paymentMethod,
        note: p.note,
        orderId: p.orderId,
      }))}
      todayISO={getTodayYangonISO()}
    />
  );
}