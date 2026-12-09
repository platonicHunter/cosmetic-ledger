import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTodayYangonISO } from "@/lib/date";
import ExpensesClient from "@/components/expenses/ExpensesClient";

export default async function ExpensesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const expenses = await prisma.expense.findMany({
    where: { userId: user.id, deletedAt: null },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 100,
  });

  return (
    <ExpensesClient
      expenses={expenses.map((e) => ({
        id: e.id,
        date: e.date,
        title: e.title,
        amount: e.amount,
        paymentMethod: e.paymentMethod,
        note: e.note,
      }))}
      todayISO={getTodayYangonISO()}
    />
  );
}