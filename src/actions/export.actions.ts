"use server";

import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getTodayYangonISO } from "@/lib/date";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

type ColumnDef = {
  header: string;
  key: string;
  width: number;
  numFmt?: string;
  align?: "left" | "right" | "center";
  wrap?: boolean;
};

function buildStyledSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  title: string,
  subtitle: string,
  columns: ColumnDef[],
  rows: Record<string, string | number>[],
  options?: {
    sumKeys?: string[];
    highlightRow?: (
      rowValues: Record<string, string | number>,
      row: ExcelJS.Row
    ) => void;
  }
) {
  const ws = wb.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 4 }],
    pageSetup: {
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      orientation: "portrait",
    },
  });

  const colCount = columns.length;
  const lastColLetter = ws.getColumn(colCount).letter;

  // Row 1: Title Banner
  ws.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = ws.getCell("A1");
  titleCell.value = title;
  titleCell.font = {
    name: "Myanmar Text",
    size: 14,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF881337" }, // Deep Rose
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 32;

  // Row 2: Subtitle / Period Banner
  ws.mergeCells(`A2:${lastColLetter}2`);
  const subCell = ws.getCell("A2");
  subCell.value = subtitle;
  subCell.font = {
    name: "Myanmar Text",
    size: 10,
    color: { argb: "FFE2E8F0" },
  };
  subCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E293B" }, // Slate 800
  };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 24;

  // Row 3: Spacer
  ws.getRow(3).height = 8;

  // Set column widths
  columns.forEach((col, idx) => {
    ws.getColumn(idx + 1).width = col.width;
  });

  // Row 4: Table Headers
  const headerRow = ws.getRow(4);
  headerRow.height = 30;
  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = {
      name: "Myanmar Text",
      size: 11,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" }, // Slate 900
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.align ?? (col.numFmt ? "right" : "left"),
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF334155" } },
      bottom: { style: "medium", color: { argb: "FFE11D48" } },
      left: { style: "thin", color: { argb: "FF334155" } },
      right: { style: "thin", color: { argb: "FF334155" } },
    };
  });

  // Data Rows (starting Row 5)
  const startRow = 5;
  rows.forEach((data, rIdx) => {
    const row = ws.getRow(startRow + rIdx);
    const hasLongText = columns.some(
      (c) => c.wrap && String(data[c.key] ?? "").length > 26
    );
    row.height = hasLongText ? 38 : 26;

    const isEven = rIdx % 2 === 1;
    columns.forEach((col, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      const val = data[col.key] ?? "";
      cell.value = val;
      cell.font = {
        name: "Myanmar Text",
        size: 11,
        color: { argb: "FF0F172A" },
      };
      if (col.numFmt && typeof val === "number") {
        cell.numFmt = col.numFmt;
      }
      cell.alignment = {
        vertical: "middle",
        horizontal: col.align ?? (col.numFmt ? "right" : "left"),
        wrapText: Boolean(col.wrap),
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isEven ? "FFF8FAFC" : "FFFFFFFF" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });

    if (options?.highlightRow) {
      options.highlightRow(data, row);
    }
  });

  // Optional TOTAL row with Excel =SUM() formulas
  if (rows.length > 0 && options?.sumKeys && options.sumKeys.length > 0) {
    const endRow = startRow + rows.length - 1;
    const totalRow = ws.getRow(endRow + 1);
    totalRow.height = 28;

    columns.forEach((col, cIdx) => {
      const cell = totalRow.getCell(cIdx + 1);
      const colLetter = ws.getColumn(cIdx + 1).letter;

      if (cIdx === 0) {
        cell.value = "TOTAL";
      } else if (options.sumKeys?.includes(col.key)) {
        cell.value = { formula: `SUM(${colLetter}${startRow}:${colLetter}${endRow})` };
        cell.numFmt = col.numFmt ?? "#,##0";
      } else {
        cell.value = "";
      }

      cell.font = {
        name: "Myanmar Text",
        size: 11,
        bold: true,
        color: { argb: "FF0F172A" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: col.align ?? (col.numFmt ? "right" : "left"),
      };
      cell.border = {
        top: { style: "medium", color: { argb: "FF64748B" } },
        bottom: { style: "double", color: { argb: "FF0F172A" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };
    });
  }

  return ws;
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
  const periodLabel = isMonth ? `Month: ${targetMonth}` : "All-Time Records";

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

  // All-time Stock Calculation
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

  // 1. Inventory Rows (Mobile-first column priority: Name, Stock, Sell, Cost, Value)
  const inventoryRows = products.map((p) => {
    const currentStock =
      (inQtyMap.get(p.id) ?? 0) +
      (adjQtyMap.get(p.id) ?? 0) -
      (soldQtyMap.get(p.id) ?? 0);
    const valuation = Math.max(0, currentStock) * p.defaultCostPrice;
    return {
      name: p.name,
      stock: currentStock,
      unit: p.unit || "pcs",
      sellPrice: p.defaultSellPrice,
      costPrice: p.defaultCostPrice,
      valuation,
      category: p.category?.name ?? "Uncategorized",
      minStock: p.minStock,
      status: p.isArchived ? "Archived" : "Active",
    };
  });

  const totalInventoryValuation = inventoryRows
    .filter((r) => r.status === "Active")
    .reduce((s, r) => s + r.valuation, 0);

  // 2. Sales Ledger Rows (Mobile-first: Date, Customer, Total, Paid, Due, Profit)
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
      .map((it) => `${it.product.name} ×${it.quantity}`)
      .join(", ");

    totalSalesRevenue += o.totalAmount;
    totalCollectedSales += o.paidAmount;
    totalUnpaidSales += due;
    totalCogs += cogs;
    totalGrossProfit += grossProfit;

    return {
      date: o.orderDate,
      voucher: `#${o.id.slice(-6).toUpperCase()}`,
      customer: o.customer.name,
      total: o.totalAmount,
      paid: o.paidAmount,
      due,
      profit: grossProfit,
      status: o.status,
      method: o.paymentMethod ?? "-",
      items: itemSummary,
      subtotal: o.subtotal,
      discount: o.discount,
      delivery: o.deliveryFee,
      cogs,
      note: o.note ?? "",
    };
  });

  // 3. Stock Movements Rows
  const movementRows = [
    ...periodStockIns.map((si) => ({
      date: si.date,
      type: "STOCK_IN",
      product: si.product.name,
      qty: si.quantity,
      unit: si.product.unit || "pcs",
      unitCost: si.unitCost,
      totalValue: si.totalCost,
      supplier: si.supplier.name,
      note: si.note ?? "",
    })),
    ...periodAdjustments.map((adj) => ({
      date: adj.date,
      type: adj.reason,
      product: adj.product.name,
      qty: adj.quantity,
      unit: adj.product.unit || "pcs",
      unitCost: adj.product.defaultCostPrice,
      totalValue: Math.abs(adj.quantity) * adj.product.defaultCostPrice,
      supplier: "-",
      note: adj.note ?? "",
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  // 4. Customers & Suppliers Ledger (Mobile-first: Type, Name, Remaining Due)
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
      type: "Customer (ရရန်)",
      name: c.name,
      due,
      opening: c.openingBalance,
      billed,
      paid: totalPaid,
      phone: c.phone ?? "",
      status: c.isArchived ? "Archived" : "Active",
      note: c.note ?? "",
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
      type: "Supplier (ပေးရန်)",
      name: sup.name,
      due,
      opening: sup.openingBalance,
      billed: purchased,
      paid,
      phone: sup.phone ?? "",
      status: sup.isArchived ? "Archived" : "Active",
      note: sup.note ?? "",
    };
  });

  const partyLedgerRows = [...customerRows, ...supplierRows];
  const totalCustomerReceivable = customerRows
    .filter((r) => r.status === "Active")
    .reduce((s, r) => s + r.due, 0);
  const totalSupplierPayable = supplierRows
    .filter((r) => r.status === "Active")
    .reduce((s, r) => s + r.due, 0);

  // 5. Expenses & Cashbook Rows
  const expenseAndCashRows = [
    ...expenses.map((ex) => ({
      date: ex.date,
      category: "Shop Expense",
      description: ex.title,
      amount: -ex.amount,
      from: ex.paymentMethod,
      to: "-",
      note: ex.note ?? "",
    })),
    ...periodCustPayments.map((cp) => ({
      date: cp.date,
      category: "Customer In",
      description: `Received from ${cp.customer.name}`,
      amount: cp.amount,
      from: "-",
      to: cp.paymentMethod,
      note: cp.note ?? "",
    })),
    ...periodSupPayments.map((sp) => ({
      date: sp.date,
      category: "Supplier Out",
      description: `Paid to ${sp.supplier.name}`,
      amount: -sp.amount,
      from: sp.paymentMethod,
      to: "-",
      note: sp.note ?? "",
    })),
    ...cashbookEntries.map((cb) => ({
      date: cb.date,
      category: cb.type,
      description:
        cb.type === "CAPITAL_IN"
          ? "Owner Capital In"
          : cb.type === "OWNER_DRAWING"
          ? "Owner Drawing"
          : "Wallet Transfer",
      amount: cb.type === "OWNER_DRAWING" ? -cb.amount : cb.amount,
      from: cb.fromMethod ?? "-",
      to: cb.toMethod ?? "-",
      note: cb.note ?? "",
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  // Summary Totals
  const totalPeriodExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalWriteOffLoss = periodAdjustments
    .filter((a) => a.reason === "DAMAGED" || a.reason === "EXPIRED")
    .reduce(
      (s, a) => s + Math.abs(a.quantity) * a.product.defaultCostPrice,
      0
    );
  const netProfit = totalGrossProfit - totalPeriodExpenses - totalWriteOffLoss;

  const summaryRows: Record<string, string | number>[] = [
    {
      section: "PROFIT & LOSS",
      metric: "Total Sales Revenue (စုစုပေါင်း ရောင်းရငွေ)",
      amount: totalSalesRevenue,
    },
    {
      section: "PROFIT & LOSS",
      metric: "Paid / Collected Sales (လက်ငင်းရငွေ)",
      amount: totalCollectedSales,
    },
    {
      section: "PROFIT & LOSS",
      metric: "Unpaid / Credit Sales (အကြွေးရောင်းငွေ)",
      amount: totalUnpaidSales,
    },
    {
      section: "PROFIT & LOSS",
      metric: "Cost of Goods Sold - COGS (ရောင်းကုန်အရင်း)",
      amount: -totalCogs,
    },
    {
      section: "PROFIT & LOSS",
      metric: "Gross Profit (အကြမ်းဖျင်းအမြတ်)",
      amount: totalGrossProfit,
    },
    {
      section: "PROFIT & LOSS",
      metric: "Operating Expenses (ဆိုင်အသုံးစရိတ်)",
      amount: -totalPeriodExpenses,
    },
    {
      section: "PROFIT & LOSS",
      metric: "Damaged / Expired Loss (ပျက်စီး/ရက်လွန်အရှုံး)",
      amount: -totalWriteOffLoss,
    },
    {
      section: "NET RESULT",
      metric: "NET PROFIT (အသားတင်အမြတ်)",
      amount: netProfit,
    },
    {
      section: "BALANCES",
      metric: "Current Stock Valuation (လက်ရှိ Stock တန်ဖိုး)",
      amount: totalInventoryValuation,
    },
    {
      section: "BALANCES",
      metric: "Customer Receivable Due (ရရန်ကျန်ငွေ)",
      amount: totalCustomerReceivable,
    },
    {
      section: "BALANCES",
      metric: "Supplier Payable Due (ပေးရန်ကျန်ငွေ)",
      amount: totalSupplierPayable,
    },
  ];

  // Create Styled Workbook
  const wb = new ExcelJS.Workbook();
  wb.creator = user.name;
  wb.created = new Date();

  // Sheet 1: Summary
  buildStyledSheet(
    wb,
    "Summary",
    `${user.name} — လချုပ်စာရင်း (Closing Report)`,
    `${periodLabel}  •  Exported on ${todayISO}`,
    [
      { header: "Section", key: "section", width: 15 },
      { header: "စာရင်းခေါင်းစဉ် (Metric)", key: "metric", width: 34, wrap: true },
      { header: "ပမာဏ (MMK)", key: "amount", width: 18, numFmt: "#,##0" },
    ],
    summaryRows,
    {
      highlightRow: (data, row) => {
        if (data.section === "NET RESULT") {
          const isPositive = Number(data.amount) >= 0;
          row.eachCell((cell) => {
            cell.font = {
              name: "Myanmar Text",
              size: 12,
              bold: true,
              color: { argb: isPositive ? "FF065F46" : "FF9F1239" },
            };
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: isPositive ? "FFD1FAE5" : "FFFFE4E6" },
            };
          });
        }
      },
    }
  );

  // Sheet 2: Sales Ledger
  buildStyledSheet(
    wb,
    "Sales Ledger",
    `${user.name} — Sales & Profit Ledger`,
    `${periodLabel}  •  ${salesRows.length} Orders`,
    [
      { header: "Date", key: "date", width: 12 },
      { header: "Customer", key: "customer", width: 18, wrap: true },
      { header: "Total (MMK)", key: "total", width: 15, numFmt: "#,##0" },
      { header: "Paid (MMK)", key: "paid", width: 15, numFmt: "#,##0" },
      { header: "Due (MMK)", key: "due", width: 15, numFmt: "#,##0" },
      { header: "Profit (MMK)", key: "profit", width: 15, numFmt: "#,##0" },
      { header: "Status", key: "status", width: 10, align: "center" },
      { header: "Method", key: "method", width: 10, align: "center" },
      { header: "Voucher", key: "voucher", width: 11, align: "center" },
      { header: "Sold Items", key: "items", width: 28, wrap: true },
      { header: "COGS (MMK)", key: "cogs", width: 14, numFmt: "#,##0" },
      { header: "Discount", key: "discount", width: 12, numFmt: "#,##0" },
      { header: "Note", key: "note", width: 20, wrap: true },
    ],
    salesRows,
    {
      sumKeys: ["total", "paid", "due", "profit", "cogs", "discount"],
      highlightRow: (data, row) => {
        if (Number(data.due) > 0) {
          const dueCell = row.getCell(5);
          dueCell.font = {
            name: "Myanmar Text",
            size: 11,
            bold: true,
            color: { argb: "FFB45309" },
          };
        }
      },
    }
  );

  // Sheet 3: Inventory
  buildStyledSheet(
    wb,
    "Inventory",
    `${user.name} — Product Inventory & Valuation`,
    `As of ${todayISO}  •  ${inventoryRows.length} Products`,
    [
      { header: "Product Name", key: "name", width: 24, wrap: true },
      { header: "Stock", key: "stock", width: 10, numFmt: "#,##0" },
      { header: "Unit", key: "unit", width: 9, align: "center" },
      { header: "Sell Price", key: "sellPrice", width: 14, numFmt: "#,##0" },
      { header: "Cost Price", key: "costPrice", width: 14, numFmt: "#,##0" },
      { header: "Stock Value", key: "valuation", width: 16, numFmt: "#,##0" },
      { header: "Category", key: "category", width: 16, wrap: true },
      { header: "Status", key: "status", width: 11, align: "center" },
    ],
    inventoryRows,
    {
      sumKeys: ["stock", "valuation"],
      highlightRow: (data, row) => {
        if (
          data.status === "Active" &&
          Number(data.stock) <= Number(data.minStock)
        ) {
          row.getCell(2).font = {
            name: "Myanmar Text",
            size: 11,
            bold: true,
            color: { argb: "FFBE123C" },
          };
        }
      },
    }
  );

  // Sheet 4: Stock Movements
  buildStyledSheet(
    wb,
    "Stock Movements",
    `${user.name} — Stock-In & Adjustments`,
    `${periodLabel}  •  ${movementRows.length} Entries`,
    [
      { header: "Date", key: "date", width: 12 },
      { header: "Product", key: "product", width: 22, wrap: true },
      { header: "Type", key: "type", width: 15 },
      { header: "Qty", key: "qty", width: 10, numFmt: "#,##0" },
      { header: "Unit", key: "unit", width: 9, align: "center" },
      { header: "Unit Cost", key: "unitCost", width: 14, numFmt: "#,##0" },
      { header: "Total Value", key: "totalValue", width: 16, numFmt: "#,##0" },
      { header: "Supplier", key: "supplier", width: 18, wrap: true },
      { header: "Note", key: "note", width: 20, wrap: true },
    ],
    movementRows,
    { sumKeys: ["totalValue"] }
  );

  // Sheet 5: Customers & Suppliers
  buildStyledSheet(
    wb,
    "Customers & Suppliers",
    `${user.name} — Receivable & Payable Balances`,
    `As of ${todayISO}`,
    [
      { header: "Name", key: "name", width: 20, wrap: true },
      { header: "Remaining Due", key: "due", width: 16, numFmt: "#,##0" },
      { header: "Type", key: "type", width: 17 },
      { header: "Total Billed", key: "billed", width: 16, numFmt: "#,##0" },
      { header: "Total Paid", key: "paid", width: 16, numFmt: "#,##0" },
      { header: "Opening Bal", key: "opening", width: 15, numFmt: "#,##0" },
      { header: "Phone", key: "phone", width: 14 },
      { header: "Status", key: "status", width: 10, align: "center" },
    ],
    partyLedgerRows,
    {
      sumKeys: ["due", "billed", "paid"],
      highlightRow: (data, row) => {
        if (Number(data.due) > 0) {
          row.getCell(2).font = {
            name: "Myanmar Text",
            size: 11,
            bold: true,
            color: { argb: "FFB45309" },
          };
        }
      },
    }
  );

  // Sheet 6: Expenses & Cashbook
  buildStyledSheet(
    wb,
    "Expenses & Cashbook",
    `${user.name} — Expenses & Wallet Cashbook`,
    `${periodLabel}  •  ${expenseAndCashRows.length} Movements`,
    [
      { header: "Date", key: "date", width: 12 },
      { header: "Description", key: "description", width: 24, wrap: true },
      { header: "Amount (MMK)", key: "amount", width: 16, numFmt: "#,##0" },
      { header: "Category", key: "category", width: 15 },
      { header: "From", key: "from", width: 11, align: "center" },
      { header: "To", key: "to", width: 11, align: "center" },
      { header: "Note", key: "note", width: 22, wrap: true },
    ],
    expenseAndCashRows,
    { sumKeys: ["amount"] }
  );

  const rawBuffer = await wb.xlsx.writeBuffer();
  const base64 = Buffer.from(new Uint8Array(rawBuffer)).toString("base64");
  const safeShopName = user.name.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const periodTag = isMonth ? targetMonth : `AllTime_${todayISO}`;
  const filename = `${safeShopName}_Ledger_${periodTag}.xlsx`;

  return { base64, filename };
}