import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import UserManagementClient from "@/components/admin/UserManagementClient";

export default async function AdminUsersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
      monthlyFee: true,
      paidAmount: true,
      billingNote: true,
      _count: {
        select: {
          products: true,
          orders: { where: { deletedAt: null } },
        },
      },
    },
  });

  return <UserManagementClient users={users} currentUserId={user.id} />;
}
