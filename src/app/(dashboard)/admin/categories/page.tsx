import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import CategoryManagementClient from "@/components/admin/CategoryManagementClient";
import { getTodayYangonISO } from "@/lib/date";

export default async function AdminCategoriesPage() {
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
  if (user.role !== "ADMIN") redirect("/");

  const categories = await prisma.productCategory.findMany({
    where: { userId: null },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { products: true } },
    },
  });

  return (
    <CategoryManagementClient
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        isActive: c.isActive,
        productCount: c._count.products,
      }))}
    />
  );
}