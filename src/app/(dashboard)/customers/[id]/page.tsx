import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import CustomerDetailClient from "@/components/customers/CustomerDetailClient";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;

  const customer = await prisma.customer.findFirst({
    where: { id, userId: user.id },
    include: {
      orders: {
        where: { deletedAt: null },
        orderBy: [{ orderDate: "desc" }, { createdAt: "desc" }],
        include: {
          items: {
            include: { product: { select: { name: true, unit: true } } },
          },
          _count: { select: { payments: { where: { deletedAt: null } } } },
        },
      },
      payments: {
        where: { deletedAt: null },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      },
    },
  });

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
          .map(
            (it) =>
              `${it.product.name} ×${it.quantity} ${it.product.unit || "pcs"}`
          )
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