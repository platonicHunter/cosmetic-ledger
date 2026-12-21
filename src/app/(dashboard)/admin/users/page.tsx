import { redirect } from "next/navigation";
import { getCurrentUser, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import UserManagementClient, {
  ManagedUserRow,
} from "@/components/admin/UserManagementClient";
import { getTodayYangonISO } from "@/lib/date";

export default async function AdminUsersPage() {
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
  if (!user || user.role !== "ADMIN") redirect("/");

  const users = await prisma.user.findMany({
    where: { role: "USER" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      username: true,
      isActive: true,
      monthlyFee: true,
      paidAmount: true,
      billingNote: true,
      subscriptionEndsAt: true,
      lastLoginAt: true,
      createdAt: true,
      subscriptionPayments: {
        orderBy: [{ paidDate: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          amount: true,
          paymentMethod: true,
          monthsAdded: true,
          paidDate: true,
          note: true,
        },
      },
      _count: {
        select: {
          products: true,
          orders: { where: { deletedAt: null } },
        },
      },
    },
  });

  const rows: ManagedUserRow[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    username: u.username,
    isActive: u.isActive,
    monthlyFee: u.monthlyFee,
    paidAmount: u.paidAmount,
    billingNote: u.billingNote,
    subscriptionEndsAt: u.subscriptionEndsAt,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
    productCount: u._count.products,
    orderCount: u._count.orders,
    payments: u.subscriptionPayments,
  }));

  return (
    <UserManagementClient
      currentAdmin={{
        id: user.id,
        name: user.name,
        username: user.username,
      }}
      users={rows}
    />
  );
}
