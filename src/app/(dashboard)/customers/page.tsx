import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import CustomersClient, {
  type CustomerSummary,
} from "@/components/customers/CustomersClient";

export default async function CustomersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [customers, orders, paymentSums] = await Promise.all([
    prisma.customer.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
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
  ]);

  const orderedMap = new Map<string, number>();
  const legacyPaidMap = new Map<string, number>();

  for (const o of orders) {
    orderedMap.set(
      o.customerId,
      (orderedMap.get(o.customerId) ?? 0) + o.totalAmount
    );
    if (o._count.payments === 0 && o.paidAmount > 0) {
      legacyPaidMap.set(
        o.customerId,
        (legacyPaidMap.get(o.customerId) ?? 0) + o.paidAmount
      );
    }
  }

  const loggedPaidMap = new Map(
    paymentSums.map((p) => [p.customerId, p._sum.amount ?? 0])
  );

  const summaries: CustomerSummary[] = customers.map((c) => {
    const totalOrdered = orderedMap.get(c.id) ?? 0;
    const totalPaid =
      (legacyPaidMap.get(c.id) ?? 0) + (loggedPaidMap.get(c.id) ?? 0);
    const balanceDue = c.openingBalance + totalOrdered - totalPaid;

    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      openingBalance: c.openingBalance,
      note: c.note,
      isArchived: c.isArchived,
      totalOrdered,
      totalPaid,
      balanceDue,
    };
  });

  return (
    <CustomersClient
      customers={summaries}
      todayISO={getTodayYangonISO()}
    />
  );
}