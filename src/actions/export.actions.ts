"use server";

import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getTodayYangonISO } from "@/lib/date";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

export async function exportAccountingExcelAction(input: {
  mode: "MONTH" | "ALL";
  month?: string; // "YYYY-MM"
}) {
  const user = await requireUser();
  const todayISO = getTodayYangonISO();
  const targetMonth =
    input.month && /^\d{4}-\d{2}$/.test(input.month)
      ? input.month
      : todayISO.slice(0, 7);
  const isMonth = input.mode === "MONTH";

  const [
    orders,
    products,
    allStockIns,
    allAdjustments,
    allOrderItems,
    customers,
    allOrdersForCust,
    customerPayments,
    suppliers,
    supplierPayments,
    expenses,
    cashbookEntries,
  ] = await Promise.all([
    prisma.order.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        ...(isMonth ? { orderDate: { startsWith: targetMonth } } : {}),
      },
      orderBy: [{ orderDate: "asc" }, { createdAt: "asc" }],
      include: {
        customer: { select: { name: true } },
        items: {
          include: { product: { select: { name: true, unit: true } } },
        },
      },
    }),
    prisma.product.findMany({
      where: { userId: user.id },
      orderBy: { name: "asc" },
      include: { category: { select: { name: true } } },
    }),
    prisma.stockIn.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      include: {
        product: { select: { name: true, unit: true } },
        supplier: { select: { name: true } },
      },
    }),
    prisma.stockAdjustment.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      include: {
        product: { select: { name: true, unit: true, defaultCostPrice: true } },
      },
    }),
    prisma.orderItem.groupBy({
      by: ["productId"],
      where: { order: { userId: user.id, deletedAt: null } },
      _sum: { quantity: true },
    }),
    prisma.customer.findMany({
      where: { userId: user.id },
      orderBy: { name: "asc" },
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
    prisma.customerPayment.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      include: { customer: { select: { name: true } } },
    }),
    prisma.supplier.findMany({
      where: { userId: user.id },
      orderBy: { name: "asc" },
    }),
    prisma.supplierPayment.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      include: { supplier: { select: { name: true } } },
    }),
    prisma.expense.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        ...(isMonth ? { date: { startsWith: targetMonth } } : {}),
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    prisma.cashbookEntry.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        ...(isMonth ? { date: { startsWith: targetMonth } } : {}),
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  // Period-filtered movements
  const periodStockIns = isMonth
    ? allStockIns.filter((s) => s.date.startsWith(targetMonth))
    : allStockIns;
  const periodAdjustments = isMonth
    ? allAdjustments.filter((a) => a.date.startsWith(targetMonth))
    : allAdjustments;
  const periodCustPayments = isMonth
    ? customerPayments.filter((p) => p.date.startsWith(targetMonth))
    : customerPayments;
  const periodSupPayments = isMonth
    ? supplierPayments.filter((p) => p.date.startsWith(targetMonth))
    : supplierPayments;

  // All-time stock map for Inventory valuation
  const inQtyMap = new Map<string, number>();
  for (const si of allStockIns) {
    inQtyMap.set(si.productId, (inQtyMap.get(si.productId) ?? 0) + si.quantity);
  }
  const adjQtyMap = new Map<string, number>();
  for (const adj of allAdjustments) {
    adjQtyMap.set(
      adj.productId,
      (adjQtyMap.get(adj.productId) ?? 0) + adj.quantity
    );
  }
  const soldQtyMap = new Map(
    allOrderItems.map((o) => [o.productId, o._sum.quantity ?? 0])
  );

  // Sheet 3: Inventory rows
  const inventoryRows = products.map((p) => {
    const currentStock =
      (inQtyMap.get(p.id) ?? 0) +
      (adjQtyMap.get(p.id) ?? 0) -
      (soldQtyMap.get(p.id) ?? 0);
    const valuation = Math.max(0, currentStock) * p.defaultCostPrice;
    return {
      "Product Name": p.name,
      Category: p.category?.name ?? "Uncategorized",
      Unit: p.unit || "pcs",
      "Cost Price (MMK)": p.defaultCostPrice,
      "Sell Price (MMK)": p.defaultSellPrice,
      "Unit Margin (MMK)": p.defaultSellPrice - p.defaultCostPrice,
      "Current Stock": currentStock,
      "Low Alert Min": p.minStock,
      "Stock Valuation (MMK)": valuation,
      Status: p.isArchived ? "Archived" : "Active",
    };
  });

  const totalInventoryValuation = inventoryRows
    .filter((r) => r.Status === "Active")
    .reduce((s, r) => s + r["Stock Valuation (MMK)"], 0);

  // Sheet 2: Sales Ledger rows
  let totalSalesRevenue = 0;
  let totalCollectedSales = 0;
  let totalUnpaidSales = 0;
  let totalCogs = 0;
  let totalGrossProfit = 0;

  const salesRows = orders.map((o) => {
    const cogs = o.items.reduce((s, it) => s + it.unitCost * it.quantity, 0);
    const grossProfit = o.totalAmount - cogs;
    const due = Math.max(0, o.totalAmount - o.paidAmount);
    const itemSummary = o.items
      .map((it) => `${it.product.name} x${it.quantity}`)
      .join(", ");

    totalSalesRevenue += o.totalAmount;
    totalCollectedSales += o.paidAmount;
    totalUnpaidSales += due;
    totalCogs += cogs;
    totalGrossProfit += grossProfit;

    return {
      Date: o.orderDate,
      "Voucher No": `#${o.id.slice(-6).toUpperCase()}`,
      Customer: o.customer.name,
      "Sold Items": itemSummary,
      "Subtotal (MMK)": o.subtotal,
      "Discount (MMK)": o.discount,
      "Delivery Fee (MMK)": o.deliveryFee,
      "Total Amount (MMK)": o.totalAmount,
      "Paid Amount (MMK)": o.paidAmount,
      "Balance Due (MMK)": due,
      Status: o.status,
      "Payment Method": o.paymentMethod ?? "-",
      "COGS (MMK)": cogs,
      "Gross Profit (MMK)": grossProfit,
      Note: o.note ?? "",
    };
  });

  // Sheet 4: Stock Movements rows
  const movementRows = [
    ...periodStockIns.map((si) => ({
      Date: si.date,
      Type: "STOCK_IN",
      Product: si.product.name,
      Unit: si.product.unit || "pcs",
      Quantity: si.quantity,
      "Unit Cost (MMK)": si.unitCost,
      "Total Value (MMK)": si.totalCost,
      Supplier: si.supplier.name,
      Note: si.note ?? "",
    })),
    ...periodAdjustments.map((adj) => ({
      Date: adj.date,
      Type: adj.reason,
      Product: adj.product.name,
      Unit: adj.product.unit || "pcs",
      Quantity: adj.quantity,
      "Unit Cost (MMK)": adj.product.defaultCostPrice,
      "Total Value (MMK)":
        Math.abs(adj.quantity) * adj.product.defaultCostPrice,
      Supplier: "-",
      Note: adj.note ?? "",
    })),
  ].sort((a, b) => a.Date.localeCompare(b.Date));

  // Sheet 5: Customers & Suppliers Ledger (All-time Balances)
  const customerRows = customers.map((c) => {
    const custOrders = allOrdersForCust.filter((o) => o.customerId === c.id);
    const billed = custOrders.reduce((s, o) => s + o.totalAmount, 0);
    const legacyPaid = custOrders
      .filter((o) => o._count.payments === 0 && o.paidAmount > 0)
      .reduce((s, o) => s + o.paidAmount, 0);
    const loggedPaid = customerPayments
      .filter((p) => p.customerId === c.id)
      .reduce((s, p) => s + p.amount, 0);
    const totalPaid = legacyPaid + loggedPaid;
    const due = Math.max(0, c.openingBalance + billed - totalPaid);

    return {
      Type: "Customer (ရရန်)",
      Name: c.name,
      Phone: c.phone ?? "",
      "Opening Balance (MMK)": c.openingBalance,
      "Total Billed / Purchased (MMK)": billed,
      "Total Paid (MMK)": totalPaid,
      "Remaining Due (MMK)": due,
      Status: c.isArchived ? "Archived" : "Active",
      Note: c.note ?? "",
    };
  });

  const supplierRows = suppliers.map((sup) => {
    const purchased = allStockIns
      .filter((si) => si.supplierId === sup.id)
      .reduce((s, si) => s + si.totalCost, 0);
    const paid = supplierPayments
      .filter((sp) => sp.supplierId === sup.id)
      .reduce((s, sp) => s + sp.amount, 0);
    const due = Math.max(0, sup.openingBalance + purchased - paid);

    return {
      Type: "Supplier (ပေးရန်)",
      Name: sup.name,
      Phone: sup.phone ?? "",
      "Opening Balance (MMK)": sup.openingBalance,
      "Total Billed / Purchased (MMK)": purchased,
      "Total Paid (MMK)": paid,
      "Remaining Due (MMK)": due,
      Status: sup.isArchived ? "Archived" : "Active",
      Note: sup.note ?? "",
    };
  });

  const partyLedgerRows = [...customerRows, ...supplierRows];
  const totalCustomerReceivable = customerRows
    .filter((r) => r.Status === "Active")
    .reduce((s, r) => s + r["Remaining Due (MMK)"], 0);
  const totalSupplierPayable = supplierRows
    .filter((r) => r.Status === "Active")
    .reduce((s, r) => s + r["Remaining Due (MMK)"], 0);

  // Sheet 6: Expenses & Cashbook rows
  const expenseAndCashRows = [
    ...expenses.map((ex) => ({
      Date: ex.date,
      Category: "Shop Expense",
      Description: ex.title,
      "From Account": ex.paymentMethod,
      "To Account": "-",
      "Amount (MMK)": -ex.amount,
      Note: ex.note ?? "",
    })),
    ...periodCustPayments.map((cp) => ({
      Date: cp.date,
      Category: "Customer Payment In",
      Description: `Received from ${cp.customer.name}`,
      "From Account": "-",
      "To Account": cp.paymentMethod,
      "Amount (MMK)": cp.amount,
      Note: cp.note ?? "",
    })),
    ...periodSupPayments.map((sp) => ({
      Date: sp.date,
      Category: "Supplier Payment Out",
      Description: `Paid to ${sp.supplier.name}`,
      "From Account": sp.paymentMethod,
      "To Account": "-",
      "Amount (MMK)": -sp.amount,
      Note: sp.note ?? "",
    })),
    ...cashbookEntries.map((cb) => ({
      Date: cb.date,
      Category: cb.type,
      Description:
        cb.type === "CAPITAL_IN"
          ? "Owner Capital In"
          : cb.type === "OWNER_DRAWING"
          ? "Owner Drawing"
          : "Wallet Transfer",
      "From Account": cb.fromMethod ?? "-",
      "To Account": cb.toMethod ?? "-",
      "Amount (MMK)":
        cb.type === "OWNER_DRAWING" ? -cb.amount : cb.amount,
      Note: cb.note ?? "",
    })),
  ].sort((a, b) => a.Date.localeCompare(b.Date));

  // Period Expense & Write-off totals for Summary Sheet
  const totalPeriodExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalWriteOffLoss = periodAdjustments
    .filter((a) => a.reason === "DAMAGED" || a.reason === "EXPIRED")
    .reduce(
      (s, a) => s + Math.abs(a.quantity) * a.product.defaultCostPrice,
      0
    );
  const netProfit = totalGrossProfit - totalPeriodExpenses - totalWriteOffLoss;

  // Sheet 1: Accounting Summary (လချုပ်စာရင်း)
  const summaryRows = [
    {
      Section: "REPORT INFO",
      "Metric (စာရင်းခေါင်းစဉ်)": "Shop Name",
      "Amount / Value": user.name,
    },
    {
      Section: "REPORT INFO",
      "Metric (စာရင်းခေါင်းစဉ်)": "Report Period (စာရင်းကာလ)",
      "Amount / Value": isMonth ? targetMonth : "All-Time Records",
    },
    {
      Section: "REPORT INFO",
      "Metric (စာရင်းခေါင်းစဉ်)": "Exported Date",
      "Amount / Value": todayISO,
    },
    {
      Section: "PROFIT & LOSS",
      "Metric (စာရင်းခေါင်းစဉ်)": "Total Sales Revenue (စုစုပေါင်း ရောင်းရငွေ)",
      "Amount / Value": totalSalesRevenue,
    },
    {
      Section: "PROFIT & LOSS",
      "Metric (စာရင်းခေါင်းစဉ်)": "Paid / Collected Sales (လက်ငင်းရငွေ)",
      "Amount / Value": totalCollectedSales,
    },
    {
      Section: "PROFIT & LOSS",
      "Metric (စာရင်းခေါင်းစဉ်)": "Unpaid / Credit Sales (အကြွေးရောင်းငွေ)",
      "Amount / Value": totalUnpaidSales,
    },
    {
      Section: "PROFIT & LOSS",
      "Metric (စာရင်းခေါင်းစဉ်)": "Cost of Goods Sold - COGS (ရောင်းကုန်အရင်းတန်ဖိုး)",
      "Amount / Value": -totalCogs,
    },
    {
      Section: "PROFIT & LOSS",
      "Metric (စာရင်းခေါင်းစဉ်)": "Gross Profit (အကြမ်းဖျင်းအမြတ်)",
      "Amount / Value": totalGrossProfit,
    },
    {
      Section: "PROFIT & LOSS",
      "Metric (စာရင်းခေါင်းစဉ်)": "Operating Expenses (ဆိုင်အသုံးစရိတ်)",
      "Amount / Value": -totalPeriodExpenses,
    },
    {
      Section: "PROFIT & LOSS",
      "Metric (စာရင်းခေါင်းစဉ်)": "Damaged / Expired Loss (ပျက်စီး/ရက်လွန် အရှုံး)",
      "Amount / Value": -totalWriteOffLoss,
    },
    {
      Section: "PROFIT & LOSS",
      "Metric (စာရင်းခေါင်းစဉ်)": "NET PROFIT (အသားတင်အမြတ်)",
      "Amount / Value": netProfit,
    },
    {
      Section: "CURRENT BALANCES",
      "Metric (စာရင်းခေါင်းစဉ်)": "Current Stock Valuation (လက်ရှိ Stock တန်ဖိုး)",
      "Amount / Value": totalInventoryValuation,
    },
    {
      Section: "CURRENT BALANCES",
      "Metric (စာရင်းခေါင်းစဉ်)": "Customer Receivable Due (ဖောက်သည် ရရန်ကျန်ငွေ)",
      "Amount / Value": totalCustomerReceivable,
    },
    {
      Section: "CURRENT BALANCES",
      "Metric (စာရင်းခေါင်းစဉ်)": "Supplier Payable Due (ကုန်သည် ပေးရန်ကျန်ငွေ)",
      "Amount / Value": totalSupplierPayable,
    },
  ];

  // Build Workbook
  const wb = XLSX.utils.book_new();

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary["!cols"] = [{ wch: 20 }, { wch: 46 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");

  const wsSales = XLSX.utils.json_to_sheet(
    salesRows.length > 0 ? salesRows : [{ Info: "No sales records for this period" }]
  );
  wsSales["!cols"] = [
    { wch: 12 },
    { wch: 12 },
    { wch: 22 },
    { wch: 36 },
    { wch: 15 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 10 },
    { wch: 14 },
    { wch: 15 },
    { wch: 16 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSales, "Sales Ledger");

  const wsInventory = XLSX.utils.json_to_sheet(
    inventoryRows.length > 0 ? inventoryRows : [{ Info: "No products recorded" }]
  );
  wsInventory["!cols"] = [
    { wch: 28 },
    { wch: 18 },
    { wch: 10 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 20 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsInventory, "Inventory");

  const wsMovements = XLSX.utils.json_to_sheet(
    movementRows.length > 0
      ? movementRows
      : [{ Info: "No stock movements for this period" }]
  );
  wsMovements["!cols"] = [
    { wch: 12 },
    { wch: 16 },
    { wch: 26 },
    { wch: 10 },
    { wch: 12 },
    { wch: 16 },
    { wch: 18 },
    { wch: 20 },
    { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMovements, "Stock Movements");

  const wsParties = XLSX.utils.json_to_sheet(
    partyLedgerRows.length > 0
      ? partyLedgerRows
      : [{ Info: "No customer or supplier records" }]
  );
  wsParties["!cols"] = [
    { wch: 18 },
    { wch: 24 },
    { wch: 16 },
    { wch: 18 },
    { wch: 22 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsParties, "Customers & Suppliers");

  const wsCash = XLSX.utils.json_to_sheet(
    expenseAndCashRows.length > 0
      ? expenseAndCashRows
      : [{ Info: "No expenses or cash movements for this period" }]
  );
  wsCash["!cols"] = [
    { wch: 12 },
    { wch: 22 },
    { wch: 30 },
    { wch: 15 },
    { wch: 15 },
    { wch: 16 },
    { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsCash, "Expenses & Cashbook");

  const base64 = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
  const safeShopName = user.name.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const periodTag = isMonth ? targetMonth : `AllTime_${todayISO}`;
  const filename = `${safeShopName}_Ledger_${periodTag}.xlsx`;

  return { base64, filename };
}