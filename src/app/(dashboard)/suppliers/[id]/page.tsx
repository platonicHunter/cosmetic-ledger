import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import SupplierDetailClient from "@/components/suppliers/SupplierDetailClient";

export default async function SupplierDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;

  const supplier = await prisma.supplier.findFirst({
    where: { id, userId: user.id },
    include: {
      stockIns: {
        where: { deletedAt: null },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        include: { product: { select: { name: true } } },
      },
      payments: {
        where: { deletedAt: null },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  if (!supplier) notFound();

  return (
    <SupplierDetailClient
      supplier={{
        id: supplier.id,
        name: supplier.name,
        phone: supplier.phone,
        openingBalance: supplier.openingBalance,
        note: supplier.note,
      }}
      stockIns={supplier.stockIns.map((si) => ({
        id: si.id,
        date: si.date,
        productName: si.product.name,
        quantity: si.quantity,
        unitCost: si.unitCost,
        totalCost: si.totalCost,
        note: si.note,
      }))}
      payments={supplier.payments.map((p) => ({
        id: p.id,
        date: p.date,
        amount: p.amount,
        paymentMethod: p.paymentMethod,
        note: p.note,
      }))}
      todayISO={getTodayYangonISO()}
    />
  );
}