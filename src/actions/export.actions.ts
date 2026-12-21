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
      row: ExcelJS.Row,
    ) => void;
  },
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

  ws.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = ws.getCell("A1");
  titleCell.value = title;
  titleCell.font = {
    name: "Pyidaungsu",
    size: 14,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF881337" },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 32;

  ws.mergeCells(`A2:${lastColLetter}2`);
  const subCell = ws.getCell("A2");
  subCell.value = subtitle;
  subCell.font = {
    name: "Pyidaungsu",
    size: 10,
    color: { argb: "FFE2E8F0" },
  };
  subCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E293B" },
  };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 24;

  ws.getRow(3).height = 8;

  columns.forEach((col, idx) => {
    ws.getColumn(idx + 1).width = col.width;
  });

  const headerRow = ws.getRow(4);
  headerRow.height = 30;
  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = {
      name: "Pyidaungsu",
      size: 11,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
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

  const startRow = 5;
  rows.forEach((data, rIdx) => {
    const row = ws.getRow(startRow + rIdx);
    const hasLongText = columns.some(
      (c) => c.wrap && String(data[c.key] ?? "").length > 26,
    );
    row.height = hasLongText ? 38 : 26;

    const isEven = rIdx % 2 === 1;
    columns.forEach((col, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      const val = data[col.key] ?? "";
      cell.value = val;
      cell.font = {
        name: "Pyidaungsu",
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
        cell.value = {
          formula: `SUM(${colLetter}${startRow}:${colLetter}${endRow})`,
        };
        cell.numFmt = col.numFmt ?? "#,##0";
      } else {
        cell.value = "";
      }

      cell.font = {
        name: "Pyidaungsu",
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
  month?: string;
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
    dailyClosings,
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
    prisma.dailyClosing.findMany({
      where: {
        userId: user.id,
        ...(isMonth ? { date: { startsWith: targetMonth } } : {}),
      },
      orderBy: { date: "asc" },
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

  const inQtyMap = new Map<string, number>();
  for (const si of allStockIns) {
    inQtyMap.set(si.productId, (inQtyMap.get(si.productId) ?? 0) + si.quantity);
  }
  const adjQtyMap = new Map<string, number>();
  for (const adj of allAdjustments) {
    adjQtyMap.set(
      adj.productId,
      (adjQtyMap.get(adj.productId) ?? 0) + adj.quantity,
    );
  }
  const soldQtyMap = new Map(
    allOrderItems.map((o) => [o.productId, o._sum.quantity ?? 0]),
  );

  // 1. Inventory Rows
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
      wholesalePrice: p.wholesalePrice ?? "",
      wholesaleMinQty: p.wholesaleMinQty ?? "",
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

  // 2. Sales Ledger Rows
  let totalSalesRevenue = 0;
  let totalCollectedSales = 0;
  let totalUnpaidSales = 0;
  let totalCogs = 0;
  let totalGrossProfit = 0;

  const salesRows = orders.map((o) => {
    const cogs = o.items.reduce(
      (s, it) => s + it.unitCost * Math.max(0, it.quantity - it.returnedQty),
      0,
    );
    const netProductRev = Math.max(0, o.subtotal - o.discount);
    const grossProfit = netProductRev - cogs;
    const due = Math.max(0, o.totalAmount - o.paidAmount);
    const itemSummary = o.items
      .map((it) => {
        const netQty = Math.max(0, it.quantity - it.returnedQty);
        return `${it.product.name} ×${netQty}${
          it.returnedQty > 0 ? ` (-${it.returnedQty} ret)` : ""
        }`;
      })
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

  // 4. Customers & Suppliers Ledger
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
      type: "ဝယ်သူထံမှ ရရန်",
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
      type: "ပစ္စည်းသွင်းသူသို့ ပေးရန်",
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

  const totalCustomerReceivable = customerRows
    .filter((r) => r.status === "Active")
    .reduce((s, r) => s + r.due, 0);
  const totalSupplierPayable = supplierRows
    .filter((r) => r.status === "Active")
    .reduce((s, r) => s + r.due, 0);

  // 5. Expenses & Cashbook Rows (internal TRANSFER excluded from SUM total)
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
      category: cp.amount < 0 ? "Sales Return Refund" : "Customer In",
      description:
        cp.amount < 0
          ? `Refunded to ${cp.customer.name}`
          : `Received from ${cp.customer.name}`,
      amount: cp.amount,
      from: cp.amount < 0 ? cp.paymentMethod : "-",
      to: cp.amount >= 0 ? cp.paymentMethod : "-",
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
    ...cashbookEntries.map((cb) => {
      const isTransfer = cb.type === "TRANSFER";
      const baseNote = cb.note ?? "";
      const transferTag = `[Transfer ${cb.amount.toLocaleString("en-US")} Ks]`;
      return {
        date: cb.date,
        category: cb.type,
        description:
          cb.type === "CAPITAL_IN"
            ? "Owner Capital In"
            : cb.type === "OWNER_DRAWING"
              ? "Owner Drawing"
              : "Wallet Transfer",
        amount: isTransfer
          ? 0
          : cb.type === "OWNER_DRAWING"
            ? -cb.amount
            : cb.amount,
        from: cb.fromMethod ?? "-",
        to: cb.toMethod ?? "-",
        note: isTransfer
          ? baseNote
            ? `${baseNote} ${transferTag}`
            : transferTag
          : baseNote,
      };
    }),
  ].sort((a, b) => a.date.localeCompare(b.date));

  // 6. Daily Closings Rows
  const dailyClosingRows = dailyClosings.map((dc) => ({
    date: dc.date,
    openingCash: dc.openingCash,
    cashSalesIn: dc.cashSalesIn,
    cashOtherIn: dc.cashOtherIn,
    cashExpensesOut: dc.cashExpensesOut,
    cashOtherOut: dc.cashOtherOut,
    expectedCash: dc.expectedCash,
    actualCash: dc.actualCash,
    difference: dc.difference,
    note: dc.note ?? "",
  }));

  // Summary Totals
  const totalPeriodExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalWriteOffLoss = periodAdjustments
    .filter((a) => a.reason === "DAMAGED" || a.reason === "EXPIRED")
    .reduce((s, a) => s + Math.abs(a.quantity) * a.product.defaultCostPrice, 0);
  const netProfit = totalGrossProfit - totalPeriodExpenses - totalWriteOffLoss;

  const summaryRows: Record<string, string | number>[] = [
    {
      section: "PROFIT & LOSS",
      metric: "Total Billed Sales (စုစုပေါင်း ရောင်းရငွေ)",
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
      metric: "Current Stock Valuation - WAC (လက်ရှိ Stock တန်ဖိုး)",
      amount: totalInventoryValuation,
    },
    {
      section: "BALANCES",
      metric: "Customer Receivable (ဝယ်သူထံမှ ရရန်ကျန်ငွေ)",
      amount: totalCustomerReceivable,
    },
    {
      section: "BALANCES",
      metric: "Supplier Payable (ပစ္စည်းသွင်းသူသို့ ပေးရန်ကျန်ငွေ)",
      amount: totalSupplierPayable,
    },
  ];

  const wb = new ExcelJS.Workbook();
  wb.creator = user.name;
  wb.created = new Date();

  buildStyledSheet(
    wb,
    "Summary",
    `${user.name} — လချုပ်စာရင်း (Closing Report)`,
    `${periodLabel}  •  Exported on ${todayISO}`,
    [
      { header: "Section", key: "section", width: 15 },
      {
        header: "စာရင်းခေါင်းစဉ် (Metric)",
        key: "metric",
        width: 34,
        wrap: true,
      },
      { header: "ပမာဏ (MMK)", key: "amount", width: 18, numFmt: "#,##0" },
    ],
    summaryRows,
    {
      highlightRow: (data, row) => {
        if (data.section === "NET RESULT") {
          const isPositive = Number(data.amount) >= 0;
          row.eachCell((cell) => {
            cell.font = {
              name: "Pyidaungsu",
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
    },
  );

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
            name: "Pyidaungsu",
            size: 11,
            bold: true,
            color: { argb: "FFB45309" },
          };
        }
      },
    },
  );

  buildStyledSheet(
    wb,
    "Inventory",
    `${user.name} — Product Inventory & Valuation (WAC)`,
    `As of ${todayISO}  •  ${inventoryRows.length} Products`,
    [
      { header: "Product Name", key: "name", width: 24, wrap: true },
      { header: "Stock", key: "stock", width: 10, numFmt: "#,##0" },
      { header: "Unit", key: "unit", width: 9, align: "center" },
      { header: "Retail Price", key: "sellPrice", width: 14, numFmt: "#,##0" },
      {
        header: "Wholesale Price",
        key: "wholesalePrice",
        width: 15,
        numFmt: "#,##0",
      },
      {
        header: "Min WS Qty",
        key: "wholesaleMinQty",
        width: 12,
        numFmt: "#,##0",
      },
      { header: "Avg Cost", key: "costPrice", width: 14, numFmt: "#,##0" },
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
            name: "Pyidaungsu",
            size: 11,
            bold: true,
            color: { argb: "FFBE123C" },
          };
        }
      },
    },
  );

  buildStyledSheet(
    wb,
    "Stock Movements",
    `${user.name} — Stock-In, Returns & Adjustments`,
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
    { sumKeys: ["totalValue"] },
  );

  const partyWs = wb.addWorksheet("Customers & Suppliers", {
    views: [{ state: "frozen", ySplit: 2 }],
    pageSetup: {
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      orientation: "portrait",
    },
  });

  const partyCols: ColumnDef[] = [
    { header: "Name", key: "name", width: 20, wrap: true },
    { header: "Remaining Due", key: "due", width: 16, numFmt: "#,##0" },
    { header: "Type", key: "type", width: 24 },
    { header: "Total Billed", key: "billed", width: 16, numFmt: "#,##0" },
    { header: "Total Paid", key: "paid", width: 16, numFmt: "#,##0" },
    { header: "Opening Bal", key: "opening", width: 15, numFmt: "#,##0" },
    { header: "Phone", key: "phone", width: 14 },
    { header: "Status", key: "status", width: 10, align: "center" },
  ];

  partyCols.forEach((col, idx) => {
    partyWs.getColumn(idx + 1).width = col.width;
  });

  partyWs.mergeCells("A1:H1");
  const partyTitle = partyWs.getCell("A1");
  partyTitle.value = `${user.name} — ဝယ်သူထံမှ ရရန် နှင့် ပစ္စည်းသွင်းသူသို့ ပေးရန် စာရင်း`;
  partyTitle.font = {
    name: "Pyidaungsu",
    size: 14,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  partyTitle.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF881337" },
  };
  partyTitle.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  partyWs.getRow(1).height = 32;

  partyWs.mergeCells("A2:H2");
  const partySub = partyWs.getCell("A2");
  partySub.value = `As of ${todayISO}  •  Receivables (ရရန်) နှင့် Payables (ပေးရန်) သီးသန့်စီ ခွဲခြားဖော်ပြချက်`;
  partySub.font = {
    name: "Pyidaungsu",
    size: 10,
    color: { argb: "FFE2E8F0" },
  };
  partySub.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E293B" },
  };
  partySub.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  partyWs.getRow(2).height = 24;

  partyWs.getRow(3).height = 10;

  let curRow = 4;
  const appendPartySection = (
    sectionBanner: string,
    bannerBg: string,
    totalLabel: string,
    sectionRows: Record<string, string | number>[],
  ) => {
    partyWs.mergeCells(`A${curRow}:H${curRow}`);
    const bannerCell = partyWs.getCell(`A${curRow}`);
    bannerCell.value = sectionBanner;
    bannerCell.font = {
      name: "Pyidaungsu",
      size: 11,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    bannerCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: bannerBg },
    };
    bannerCell.alignment = {
      vertical: "middle",
      horizontal: "left",
      indent: 1,
    };
    partyWs.getRow(curRow).height = 26;
    curRow++;

    const headerRow = partyWs.getRow(curRow);
    headerRow.height = 28;
    partyCols.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = {
        name: "Pyidaungsu",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0F172A" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: col.align ?? (col.numFmt ? "right" : "left"),
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF334155" } },
        bottom: { style: "medium", color: { argb: "FFE11D48" } },
        left: { style: "thin", color: { argb: "FF334155" } },
        right: { style: "thin", color: { argb: "FF334155" } },
      };
    });
    curRow++;

    if (sectionRows.length === 0) {
      partyWs.mergeCells(`A${curRow}:H${curRow}`);
      const emptyCell = partyWs.getCell(`A${curRow}`);
      emptyCell.value = "စာရင်းမရှိသေးပါ";
      emptyCell.font = {
        name: "Pyidaungsu",
        size: 10,
        italic: true,
        color: { argb: "FF64748B" },
      };
      emptyCell.alignment = { vertical: "middle", horizontal: "center" };
      partyWs.getRow(curRow).height = 24;
      curRow++;
      return;
    }

    const startIdx = curRow;
    sectionRows.forEach((data, rIdx) => {
      const row = partyWs.getRow(curRow);
      row.height = 26;
      const isEven = rIdx % 2 === 1;

      partyCols.forEach((col, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        const val = data[col.key] ?? "";
        cell.value = val;
        cell.font = {
          name: "Pyidaungsu",
          size: 11,
          bold: col.key === "due" && Number(val) > 0,
          color: {
            argb:
              col.key === "due" && Number(val) > 0 ? "FFB45309" : "FF0F172A",
          },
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
      curRow++;
    });

    const endIdx = curRow - 1;
    const totalRow = partyWs.getRow(curRow);
    totalRow.height = 28;
    const sumKeys = ["due", "billed", "paid"];

    partyCols.forEach((col, cIdx) => {
      const cell = totalRow.getCell(cIdx + 1);
      const colLetter = partyWs.getColumn(cIdx + 1).letter;

      if (cIdx === 0) {
        cell.value = totalLabel;
      } else if (sumKeys.includes(col.key)) {
        cell.value = {
          formula: `SUM(${colLetter}${startIdx}:${colLetter}${endIdx})`,
        };
        cell.numFmt = "#,##0";
      } else {
        cell.value = "";
      }

      cell.font = {
        name: "Pyidaungsu",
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
    curRow++;
  };

  appendPartySection(
    "၁။ ဝယ်သူများထံမှ ရရန်စာရင်း (Customer Receivables)",
    "FF065F46",
    "TOTAL (ရရန်စုစုပေါင်း)",
    customerRows,
  );

  partyWs.getRow(curRow).height = 14;
  curRow++;

  appendPartySection(
    "၂။ ပစ္စည်းသွင်းသူများသို့ ပေးရန်စာရင်း (Supplier Payables)",
    "FF9F1239",
    "TOTAL (ပေးရန်စုစုပေါင်း)",
    supplierRows,
  );

  buildStyledSheet(
    wb,
    "Expenses & Cashbook",
    `${user.name} — Expenses, Refunds & Wallet Cashbook`,
    `${periodLabel}  •  ${expenseAndCashRows.length} Movements`,
    [
      { header: "Date", key: "date", width: 12 },
      { header: "Description", key: "description", width: 24, wrap: true },
      { header: "Amount (MMK)", key: "amount", width: 16, numFmt: "#,##0" },
      { header: "Category", key: "category", width: 17 },
      { header: "From", key: "from", width: 11, align: "center" },
      { header: "To", key: "to", width: 11, align: "center" },
      { header: "Note", key: "note", width: 22, wrap: true },
    ],
    expenseAndCashRows,
    { sumKeys: ["amount"] },
  );

  buildStyledSheet(
    wb,
    "Daily Closings",
    `${user.name} — Daily Cash Closing & Reconciliation`,
    `${periodLabel}  •  ${dailyClosingRows.length} Closed Days`,
    [
      { header: "Date", key: "date", width: 12 },
      {
        header: "Opening Cash",
        key: "openingCash",
        width: 15,
        numFmt: "#,##0",
      },
      {
        header: "Cash Sales In",
        key: "cashSalesIn",
        width: 15,
        numFmt: "#,##0",
      },
      {
        header: "Other Cash In",
        key: "cashOtherIn",
        width: 15,
        numFmt: "#,##0",
      },
      {
        header: "Cash Expenses",
        key: "cashExpensesOut",
        width: 15,
        numFmt: "#,##0",
      },
      {
        header: "Other Cash Out",
        key: "cashOtherOut",
        width: 15,
        numFmt: "#,##0",
      },
      {
        header: "Expected Cash",
        key: "expectedCash",
        width: 16,
        numFmt: "#,##0",
      },
      { header: "Actual Cash", key: "actualCash", width: 16, numFmt: "#,##0" },
      { header: "Difference", key: "difference", width: 15, numFmt: "#,##0" },
      { header: "Note", key: "note", width: 22, wrap: true },
    ],
    dailyClosingRows,
    {
      sumKeys: [
        "cashSalesIn",
        "cashOtherIn",
        "cashExpensesOut",
        "cashOtherOut",
        "difference",
      ],
      highlightRow: (data, row) => {
        const diff = Number(data.difference);
        if (diff !== 0) {
          row.getCell(9).font = {
            name: "Pyidaungsu",
            size: 11,
            bold: true,
            color: { argb: diff < 0 ? "FFBE123C" : "FF0369A1" },
          };
        }
      },
    },
  );

  const rawBuffer = await wb.xlsx.writeBuffer();
  const base64 = Buffer.from(new Uint8Array(rawBuffer)).toString("base64");
  const safeShopName = user.name.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const periodTag = isMonth ? targetMonth : `AllTime_${todayISO}`;
  const filename = `${safeShopName}_Ledger_${periodTag}.xlsx`;

  return { base64, filename };
}
