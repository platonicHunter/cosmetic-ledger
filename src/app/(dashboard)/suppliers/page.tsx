import { redirect } from "next/navigation";
import { getCurrentUser, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import SuppliersClient, {
  type SupplierSummary,
} from "@/components/suppliers/SuppliersClient";

export default async function SuppliersPage() {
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

  const [suppliers, purchaseSums, paymentSums] = await Promise.all([
    prisma.supplier.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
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

  const purchaseMap = new Map(
    purchaseSums.map((p) => [p.supplierId, p._sum.totalCost ?? 0]),
  );
  const paymentMap = new Map(
    paymentSums.map((p) => [p.supplierId, p._sum.amount ?? 0]),
  );

  const summaries: SupplierSummary[] = suppliers.map((s) => {
    const totalPurchased = purchaseMap.get(s.id) ?? 0;
    const totalPaid = paymentMap.get(s.id) ?? 0;
    return {
      id: s.id,
      name: s.name,
      phone: s.phone,
      openingBalance: s.openingBalance,
      note: s.note,
      isArchived: s.isArchived,
      totalPurchased,
      totalPaid,
      balanceDue: s.openingBalance + totalPurchased - totalPaid,
    };
  });

  return (
    <SuppliersClient suppliers={summaries} todayISO={getTodayYangonISO()} />
  );
}
