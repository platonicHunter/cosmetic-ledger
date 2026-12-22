"use server";

import { revalidatePath } from "next/cache";
import ExcelJS from "exceljs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { assertDateUnlocked } from "@/lib/period-lock";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required");
  return user;
}

function revalidateInventoryPaths() {
  revalidatePath("/products");
  revalidatePath("/sales");
  revalidatePath("/pos");
  revalidatePath("/");
}

// ============================================================================
// SHOP-SPECIFIC PRODUCT CATEGORY
// ============================================================================

export async function createShopCategoryAction(rawName: string) {
  const user = await requireUser();
  const name = rawName.trim();
  if (!name) {
    return { error: "Category အမည် ထည့်သွင်းပါ" };
  }
  if (name.length > 60) {
    return { error: "Category အမည် ရှည်လွန်းပါသည်" };
  }

  const existing = await prisma.productCategory.findFirst({
    where: {
      OR: [{ userId: user.id }, { userId: null }],
      name: { equals: name, mode: "insensitive" },
    },
    select: { id: true, name: true, userId: true },
  });

  if (existing) {
    return { error: `"${existing.name}" Category ရှိပြီးသား ဖြစ်ပါသည်` };
  }

  const created = await prisma.productCategory.create({
    data: {
      userId: user.id,
      name,
      isActive: true,
    },
    select: { id: true, name: true },
  });

  revalidateInventoryPaths();
  return {
    success: true,
    category: { id: created.id, name: created.name, isOwn: true },
  };
}

// ============================================================================
// PRODUCT CRUD (WITH BARCODE, WHOLESALE PRICE/MIN QTY & EXPIRY DATE)
// ============================================================================

const optionalPriceSchema = z
  .union([z.coerce.number().int().min(0), z.null(), z.literal("")])
  .optional()
  .transform((val) => {
    if (val === "" || val === null || val === undefined) return null;
    return Number.isFinite(val) ? val : null;
  });

const optionalMinQtySchema = z
  .union([z.coerce.number().int().min(0), z.null(), z.literal("")])
  .optional()
  .transform((val) => {
    if (val === "" || val === null || val === undefined) return null;
    return Number.isFinite(val) && val > 0 ? val : null;
  });

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Invalid expiry date format",
  )
  .transform((val) => (val && val.length > 0 ? val : null));

const createProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required"),
  categoryId: z.string().trim().optional(),
  barcode: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  unit: z.string().trim().min(1).default("pcs"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  defaultCostPrice: z.coerce.number().int().min(0),
  defaultSellPrice: z.coerce.number().int().min(0),
  wholesalePrice: optionalPriceSchema,
  wholesaleMinQty: optionalMinQtySchema,
  expiryDate: optionalDateSchema,
  minStock: z.coerce.number().int().min(0).default(2),
  openingStock: z.coerce.number().int().min(0).default(0),
});

export async function createProductAction(
  input: z.input<typeof createProductSchema>,
) {
  const user = await requireUser();
  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  if (
    parsed.data.wholesaleMinQty !== null &&
    parsed.data.wholesalePrice === null
  ) {
    return {
      error:
        "လက်ကားအနည်းဆုံး အရေအတွက် သတ်မှတ်ပါက လက်ကားဈေး (Wholesale Price) ပါ ထည့်သွင်းပေးပါ",
    };
  }

  try {
    if (parsed.data.openingStock > 0) {
      await assertDateUnlocked(user.id, parsed.data.date);
    }

    if (parsed.data.categoryId) {
      const cat = await prisma.productCategory.findFirst({
        where: {
          id: parsed.data.categoryId,
          OR: [{ userId: user.id }, { userId: null }],
        },
        select: { id: true },
      });
      if (!cat) {
        return { error: "Selected category not found" };
      }
    }

    if (parsed.data.barcode) {
      const dupBarcode = await prisma.product.findFirst({
        where: { userId: user.id, barcode: parsed.data.barcode },
        select: { name: true },
      });
      if (dupBarcode) {
        return {
          error: `Barcode "${parsed.data.barcode}" ကို "${dupBarcode.name}" တွင် အသုံးပြုထားပြီးသား ဖြစ်ပါသည်`,
        };
      }
    }

    await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          userId: user.id,
          name: parsed.data.name,
          categoryId: parsed.data.categoryId || null,
          barcode: parsed.data.barcode,
          unit: parsed.data.unit,
          defaultCostPrice: parsed.data.defaultCostPrice,
          defaultSellPrice: parsed.data.defaultSellPrice,
          wholesalePrice: parsed.data.wholesalePrice,
          wholesaleMinQty: parsed.data.wholesaleMinQty,
          expiryDate: parsed.data.expiryDate,
          minStock: parsed.data.minStock,
        },
      });

      if (parsed.data.openingStock > 0) {
        await tx.stockAdjustment.create({
          data: {
            userId: user.id,
            productId: product.id,
            date: parsed.data.date,
            quantity: parsed.data.openingStock,
            reason: "OPENING_STOCK",
            note: "Initial opening stock",
          },
        });
      }
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to create product",
    };
  }

  revalidateInventoryPaths();
  return { success: true };
}

const updateProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required"),
  categoryId: z.string().trim().optional(),
  barcode: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  unit: z.string().trim().min(1).default("pcs"),
  defaultCostPrice: z.coerce.number().int().min(0),
  defaultSellPrice: z.coerce.number().int().min(0),
  wholesalePrice: optionalPriceSchema,
  wholesaleMinQty: optionalMinQtySchema,
  expiryDate: optionalDateSchema,
  minStock: z.coerce.number().int().min(0).default(2),
});

export async function updateProductAction(
  productId: string,
  input: z.input<typeof updateProductSchema>,
) {
  const user = await requireUser();
  const parsed = updateProductSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  if (
    parsed.data.wholesaleMinQty !== null &&
    parsed.data.wholesalePrice === null
  ) {
    return {
      error:
        "လက်ကားအနည်းဆုံး အရေအတွက် သတ်မှတ်ပါက လက်ကားဈေး (Wholesale Price) ပါ ထည့်သွင်းပေးပါ",
    };
  }

  const existing = await prisma.product.findFirst({
    where: { id: productId, userId: user.id },
  });
  if (!existing) return { error: "Product not found" };

  if (parsed.data.categoryId) {
    const cat = await prisma.productCategory.findFirst({
      where: {
        id: parsed.data.categoryId,
        OR: [{ userId: user.id }, { userId: null }],
      },
      select: { id: true },
    });
    if (!cat) {
      return { error: "Selected category not found" };
    }
  }

  if (parsed.data.barcode) {
    const dupBarcode = await prisma.product.findFirst({
      where: {
        userId: user.id,
        barcode: parsed.data.barcode,
        id: { not: productId },
      },
      select: { name: true },
    });
    if (dupBarcode) {
      return {
        error: `Barcode "${parsed.data.barcode}" ကို "${dupBarcode.name}" တွင် အသုံးပြုထားပြီးသား ဖြစ်ပါသည်`,
      };
    }
  }

  await prisma.product.update({
    where: { id: productId },
    data: {
      name: parsed.data.name,
      categoryId: parsed.data.categoryId || null,
      barcode: parsed.data.barcode,
      unit: parsed.data.unit,
      defaultCostPrice: parsed.data.defaultCostPrice,
      defaultSellPrice: parsed.data.defaultSellPrice,
      wholesalePrice: parsed.data.wholesalePrice,
      wholesaleMinQty: parsed.data.wholesaleMinQty,
      expiryDate: parsed.data.expiryDate,
      minStock: parsed.data.minStock,
    },
  });

  revalidateInventoryPaths();
  return { success: true };
}

export async function toggleArchiveProductAction(productId: string) {
  const user = await requireUser();
  const existing = await prisma.product.findFirst({
    where: { id: productId, userId: user.id },
  });
  if (!existing) return { error: "Product not found" };

  await prisma.product.update({
    where: { id: productId },
    data: { isArchived: !existing.isArchived },
  });

  revalidateInventoryPaths();
  return { success: true };
}

export async function deleteProductAction(productId: string) {
  const user = await requireUser();
  const product = await prisma.product.findFirst({
    where: { id: productId, userId: user.id },
    include: {
      _count: {
        select: {
          orderItems: true,
          stockIns: true,
          adjustments: {
            where: { reason: { not: "OPENING_STOCK" } },
          },
        },
      },
    },
  });

  if (!product) return { error: "Product not found" };
  const linked =
    product._count.orderItems +
    product._count.stockIns +
    product._count.adjustments;
  if (linked > 0) {
    return {
      error:
        "အရောင်း/အဝယ် မှတ်တမ်းရှိပြီးသား ပစ္စည်းကို ဖျက်၍မရပါ — Archive လုပ်ထားနိုင်ပါသည်",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.stockAdjustment.deleteMany({
        where: { productId, userId: user.id },
      });
      await tx.product.delete({ where: { id: productId } });
    });
  } catch {
    return {
      error:
        "မှတ်တမ်းဟောင်းများ ချိတ်ဆက်ထားသောကြောင့် ဖျက်၍မရပါ — Archive လုပ်ထားနိုင်ပါသည်",
    };
  }

  revalidateInventoryPaths();
  return { success: true };
}

// ============================================================================
// STOCK-IN & ADJUSTMENTS
// ============================================================================

const stockInSchema = z.object({
  supplierId: z.string().min(1, "Select a supplier"),
  productId: z.string().min(1, "Select a product"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitCost: z.coerce.number().int().min(0, "Unit cost cannot be negative"),
  note: z.string().trim().optional(),
  costMode: z.enum(["WAC", "LATEST", "KEEP"]).default("WAC"),
});

export async function createStockInAction(
  input: z.input<typeof stockInSchema>,
) {
  const user = await requireUser();
  const parsed = stockInSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await assertDateUnlocked(user.id, parsed.data.date);

    await prisma.$transaction(async (tx) => {
      const [product, supplier] = await Promise.all([
        tx.product.findFirst({
          where: { id: parsed.data.productId, userId: user.id },
        }),
        tx.supplier.findFirst({
          where: { id: parsed.data.supplierId, userId: user.id },
          select: { id: true },
        }),
      ]);
      if (!product) throw new Error("Product not found");
      if (!supplier) throw new Error("Supplier not found");

      const [inSum, adjSum, soldSum] = await Promise.all([
        tx.stockIn.aggregate({
          where: {
            userId: user.id,
            productId: product.id,
            deletedAt: null,
          },
          _sum: { quantity: true },
        }),
        tx.stockAdjustment.aggregate({
          where: {
            userId: user.id,
            productId: product.id,
            deletedAt: null,
          },
          _sum: { quantity: true },
        }),
        tx.orderItem.aggregate({
          where: {
            productId: product.id,
            order: { userId: user.id, deletedAt: null },
          },
          _sum: { quantity: true },
        }),
      ]);

      const currentStock = Math.max(
        0,
        (inSum._sum.quantity ?? 0) +
          (adjSum._sum.quantity ?? 0) -
          (soldSum._sum.quantity ?? 0),
      );

      const newQty = parsed.data.quantity;
      const newUnitCost = parsed.data.unitCost;
      const totalCost = newQty * newUnitCost;

      await tx.stockIn.create({
        data: {
          userId: user.id,
          supplierId: supplier.id,
          productId: product.id,
          date: parsed.data.date,
          quantity: newQty,
          unitCost: newUnitCost,
          totalCost,
          note: parsed.data.note || null,
        },
      });

      if (parsed.data.costMode === "WAC") {
        const totalUnits = currentStock + newQty;
        const wacCost =
          totalUnits > 0
            ? Math.round(
                (currentStock * product.defaultCostPrice +
                  newQty * newUnitCost) /
                  totalUnits,
              )
            : newUnitCost;

        await tx.product.update({
          where: { id: product.id },
          data: { defaultCostPrice: wacCost },
        });
      } else if (parsed.data.costMode === "LATEST") {
        await tx.product.update({
          where: { id: product.id },
          data: { defaultCostPrice: newUnitCost },
        });
      }
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to record stock-in",
    };
  }

  revalidateInventoryPaths();
  revalidatePath("/suppliers");
  return { success: true };
}

export async function deleteStockInAction(stockInId: string) {
  const user = await requireUser();
  const record = await prisma.stockIn.findFirst({
    where: { id: stockInId, userId: user.id, deletedAt: null },
  });
  if (!record) return { error: "Stock-in record not found" };

  try {
    await assertDateUnlocked(user.id, record.date);
    await prisma.stockIn.update({
      where: { id: stockInId },
      data: { deletedAt: new Date() },
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to void stock-in",
    };
  }

  revalidateInventoryPaths();
  revalidatePath("/suppliers");
  return { success: true };
}

const adjustmentSchema = z.object({
  productId: z.string().min(1, "Select a product"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantity: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0, "Quantity cannot be 0"),
  reason: z.enum(["DAMAGED", "EXPIRED", "INTERNAL_USE", "CORRECTION"]),
  note: z.string().trim().optional(),
});

export async function createStockAdjustmentAction(
  input: z.input<typeof adjustmentSchema>,
) {
  const user = await requireUser();
  const parsed = adjustmentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await assertDateUnlocked(user.id, parsed.data.date);

    const product = await prisma.product.findFirst({
      where: { id: parsed.data.productId, userId: user.id },
      select: { id: true },
    });
    if (!product) return { error: "Product not found" };

    const signedQty =
      parsed.data.reason === "DAMAGED" ||
      parsed.data.reason === "EXPIRED" ||
      parsed.data.reason === "INTERNAL_USE"
        ? -Math.abs(parsed.data.quantity)
        : parsed.data.quantity;

    await prisma.stockAdjustment.create({
      data: {
        userId: user.id,
        productId: product.id,
        date: parsed.data.date,
        quantity: signedQty,
        reason: parsed.data.reason,
        note: parsed.data.note || null,
      },
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to save adjustment",
    };
  }

  revalidateInventoryPaths();
  revalidatePath("/reports");
  return { success: true };
}

export async function deleteStockAdjustmentAction(adjustmentId: string) {
  const user = await requireUser();
  const record = await prisma.stockAdjustment.findFirst({
    where: { id: adjustmentId, userId: user.id, deletedAt: null },
  });
  if (!record) return { error: "Adjustment record not found" };

  try {
    await assertDateUnlocked(user.id, record.date);
    await prisma.stockAdjustment.update({
      where: { id: adjustmentId },
      data: { deletedAt: new Date() },
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to void adjustment",
    };
  }

  revalidateInventoryPaths();
  revalidatePath("/reports");
  return { success: true };
}

// ============================================================================
// EXCEL BULK IMPORT (TEMPLATE DOWNLOAD + .XLSX PARSE & TRANSACTION INSERT)
// ============================================================================

export async function downloadProductImportTemplateAction() {
  const user = await requireUser();

  const categories = await prisma.productCategory.findMany({
    where: {
      isActive: true,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: { name: true },
    orderBy: { name: "asc" },
    take: 2,
  });

  const sampleCat1 = categories[0]?.name || "Skincare";
  const sampleCat2 = categories[1]?.name || sampleCat1;

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Products Template");

  sheet.columns = [
    { header: "Product Name", key: "name", width: 32 },
    { header: "Category", key: "category", width: 20 },
    { header: "Barcode", key: "barcode", width: 18 },
    { header: "Unit", key: "unit", width: 12 },
    { header: "Cost Price", key: "cost", width: 15 },
    { header: "Sell Price", key: "sell", width: 15 },
    { header: "Wholesale Price", key: "wholesale", width: 17 },
    { header: "Min Wholesale Qty", key: "wholesaleMinQty", width: 19 },
    { header: "Opening Stock", key: "stock", width: 15 },
    { header: "Min Stock", key: "minStock", width: 13 },
    { header: "Expiry Date", key: "expiry", width: 16 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE11D48" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 24;

  sheet.addRow({
    name: "NIVEA Body Lotion 400ml",
    category: sampleCat1,
    barcode: "8850001234567",
    unit: "bottle",
    cost: 12000,
    sell: 15000,
    wholesale: 13800,
    wholesaleMinQty: 5,
    stock: 20,
    minStock: 3,
    expiry: "2027-12-31",
  });

  sheet.addRow({
    name: "Velvet Lip Tint #02 Rose",
    category: sampleCat2,
    barcode: "",
    unit: "pcs",
    cost: 6500,
    sell: 9500,
    wholesale: 8500,
    wholesaleMinQty: 10,
    stock: 15,
    minStock: 5,
    expiry: "",
  });

  const outBuffer = await workbook.xlsx.writeBuffer();
  const base64 = Buffer.from(outBuffer).toString("base64");

  return {
    base64,
    filename: "product-import-template.xlsx",
  };
}

const bulkImportSchema = z.object({
  base64: z.string().min(1, "Excel file is empty"),
  openingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
});

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "object") {
    if ("text" in val && typeof val.text === "string") return val.text.trim();
    if ("result" in val && val.result !== undefined) {
      if (val.result instanceof Date)
        return val.result.toISOString().slice(0, 10);
      return String(val.result).trim();
    }
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText
        .map((r) => r.text)
        .join("")
        .trim();
    }
  }
  return String(val).trim();
}

function cellToNonNegInt(val: ExcelJS.CellValue, fallback = 0): number | null {
  const raw = cellToString(val).replace(/,/g, "");
  if (!raw) return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num);
}

export async function bulkImportProductsAction(
  input: z.input<typeof bulkImportSchema>,
) {
  const user = await requireUser();
  const parsed = bulkImportSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const rawBuf = Buffer.from(parsed.data.base64, "base64");
    const arrayBuffer = rawBuf.buffer.slice(
      rawBuf.byteOffset,
      rawBuf.byteOffset + rawBuf.byteLength,
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);

    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return { error: "Excel ဖိုင်ထဲတွင် Worksheet မတွေ့ပါ" };
    }

    const headerRow = sheet.getRow(1);
    const colIdx = {
      name: 1,
      category: 2,
      barcode: -1,
      unit: 3,
      cost: 4,
      sell: 5,
      wholesale: -1,
      wholesaleMinQty: -1,
      stock: 6,
      minStock: 7,
      expiry: -1,
    };

    headerRow.eachCell((cell, colNumber) => {
      const h = cellToString(cell.value).toLowerCase();
      if (h.includes("product") || h === "name") colIdx.name = colNumber;
      else if (h.includes("category")) colIdx.category = colNumber;
      else if (h.includes("barcode") || h.includes("sku"))
        colIdx.barcode = colNumber;
      else if (h.includes("unit")) colIdx.unit = colNumber;
      else if (h.includes("cost")) colIdx.cost = colNumber;
      else if (
        h.includes("wholesale") &&
        (h.includes("qty") || h.includes("min"))
      )
        colIdx.wholesaleMinQty = colNumber;
      else if (h.includes("wholesale")) colIdx.wholesale = colNumber;
      else if (h.includes("sell") || h.includes("price"))
        colIdx.sell = colNumber;
      else if (h.includes("opening") || h === "stock") colIdx.stock = colNumber;
      else if (h.includes("min")) colIdx.minStock = colNumber;
      else if (h.includes("exp")) colIdx.expiry = colNumber;
    });

    type ParsedImportRow = {
      name: string;
      categoryName: string;
      barcode: string | null;
      unit: string;
      costPrice: number;
      sellPrice: number;
      wholesalePrice: number | null;
      wholesaleMinQty: number | null;
      openingStock: number;
      minStock: number;
      expiryDate: string | null;
    };

    const rowsToImport: ParsedImportRow[] = [];

    for (let r = 2; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const name = cellToString(row.getCell(colIdx.name).value);
      const categoryName = cellToString(row.getCell(colIdx.category).value);
      const barcodeRaw =
        colIdx.barcode > 0
          ? cellToString(row.getCell(colIdx.barcode).value)
          : "";
      const unitRaw = cellToString(row.getCell(colIdx.unit).value);
      const costVal = cellToNonNegInt(row.getCell(colIdx.cost).value, 0);
      const sellVal = cellToNonNegInt(row.getCell(colIdx.sell).value, 0);
      const wholesaleRaw =
        colIdx.wholesale > 0
          ? cellToString(row.getCell(colIdx.wholesale).value)
          : "";
      const wholesaleVal =
        colIdx.wholesale > 0 && wholesaleRaw
          ? cellToNonNegInt(row.getCell(colIdx.wholesale).value, 0)
          : null;
      const wsMinQtyRaw =
        colIdx.wholesaleMinQty > 0
          ? cellToString(row.getCell(colIdx.wholesaleMinQty).value)
          : "";
      const wsMinQtyParsed =
        colIdx.wholesaleMinQty > 0 && wsMinQtyRaw
          ? cellToNonNegInt(row.getCell(colIdx.wholesaleMinQty).value, 0)
          : null;
      const stockVal = cellToNonNegInt(row.getCell(colIdx.stock).value, 0);
      const minStockVal = cellToNonNegInt(
        row.getCell(colIdx.minStock).value,
        2,
      );
      const expiryRaw =
        colIdx.expiry > 0 ? cellToString(row.getCell(colIdx.expiry).value) : "";

      if (
        !name &&
        !categoryName &&
        !unitRaw &&
        costVal === 0 &&
        sellVal === 0
      ) {
        continue;
      }

      if (!name) {
        return { error: `Row ${r}: Product Name ထည့်သွင်းရန် လိုအပ်ပါသည်` };
      }
      if (
        costVal === null ||
        sellVal === null ||
        stockVal === null ||
        minStockVal === null ||
        (wholesaleRaw && wholesaleVal === null) ||
        (wsMinQtyRaw && wsMinQtyParsed === null)
      ) {
        return {
          error: `Row ${r} ("${name}"): ဈေးနှုန်းနှင့် အရေအတွက်များသည် 0 နှင့်အထက် ဂဏန်းဖြစ်ရပါမည်`,
        };
      }
      const normalizedWsMinQty =
        wsMinQtyParsed !== null && wsMinQtyParsed > 0 ? wsMinQtyParsed : null;

      if (normalizedWsMinQty !== null && wholesaleVal === null) {
        return {
          error: `Row ${r} ("${name}"): Min Wholesale Qty သတ်မှတ်ပါက Wholesale Price ပါ ထည့်သွင်းရပါမည်`,
        };
      }
      if (expiryRaw && !/^\d{4}-\d{2}-\d{2}$/.test(expiryRaw)) {
        return {
          error: `Row ${r} ("${name}"): Expiry Date သည် YYYY-MM-DD ပုံစံ (ဥပမာ 2027-12-31) ဖြစ်ရပါမည်`,
        };
      }

      rowsToImport.push({
        name,
        categoryName,
        barcode: barcodeRaw || null,
        unit: unitRaw || "pcs",
        costPrice: costVal,
        sellPrice: sellVal,
        wholesalePrice: wholesaleVal,
        wholesaleMinQty: normalizedWsMinQty,
        openingStock: stockVal,
        minStock: minStockVal,
        expiryDate: expiryRaw || null,
      });
    }

    if (rowsToImport.length === 0) {
      return {
        error: "Excel ဖိုင်ထဲတွင် ထည့်သွင်းမည့် ပစ္စည်းစာရင်း မပါဝင်ပါ",
      };
    }

    if (rowsToImport.length > 500) {
      return {
        error: "တစ်ကြိမ်လျှင် အများဆုံး ပစ္စည်း ၅၀၀ အထိသာ Import တင်နိုင်ပါသည်",
      };
    }

    if (rowsToImport.some((r) => r.openingStock > 0)) {
      await assertDateUnlocked(user.id, parsed.data.openingDate);
    }

    const [categories, existingProducts] = await Promise.all([
      prisma.productCategory.findMany({
        where: {
          isActive: true,
          OR: [{ userId: user.id }, { userId: null }],
        },
        select: { id: true, name: true },
      }),
      prisma.product.findMany({
        where: { userId: user.id },
        select: { name: true, barcode: true },
      }),
    ]);

    const categoryByLower = new Map(
      categories.map((c) => [c.name.trim().toLowerCase(), c.id]),
    );
    const existingNames = new Set(
      existingProducts.map((p) => p.name.trim().toLowerCase()),
    );
    const existingBarcodes = new Set(
      existingProducts
        .map((p) => p.barcode?.trim().toLowerCase())
        .filter((b): b is string => Boolean(b)),
    );

    let importedCount = 0;
    let skippedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const item of rowsToImport) {
        const key = item.name.toLowerCase();
        if (existingNames.has(key)) {
          skippedCount++;
          continue;
        }
        existingNames.add(key);

        let safeBarcode = item.barcode;
        if (safeBarcode) {
          const bKey = safeBarcode.toLowerCase();
          if (existingBarcodes.has(bKey)) {
            safeBarcode = null;
          } else {
            existingBarcodes.add(bKey);
          }
        }

        let matchedCategoryId: string | null = null;
        if (item.categoryName) {
          const catKey = item.categoryName.toLowerCase();
          matchedCategoryId = categoryByLower.get(catKey) ?? null;
          if (!matchedCategoryId) {
            const newCat = await tx.productCategory.create({
              data: {
                userId: user.id,
                name: item.categoryName,
                isActive: true,
              },
              select: { id: true },
            });
            matchedCategoryId = newCat.id;
            categoryByLower.set(catKey, newCat.id);
          }
        }

        const created = await tx.product.create({
          data: {
            userId: user.id,
            name: item.name,
            categoryId: matchedCategoryId,
            barcode: safeBarcode,
            unit: item.unit,
            defaultCostPrice: item.costPrice,
            defaultSellPrice: item.sellPrice,
            wholesalePrice: item.wholesalePrice,
            wholesaleMinQty: item.wholesaleMinQty,
            expiryDate: item.expiryDate,
            minStock: item.minStock,
          },
        });

        if (item.openingStock > 0) {
          await tx.stockAdjustment.create({
            data: {
              userId: user.id,
              productId: created.id,
              date: parsed.data.openingDate,
              quantity: item.openingStock,
              reason: "OPENING_STOCK",
              note: "Excel bulk import",
            },
          });
        }

        importedCount++;
      }
    });

    revalidateInventoryPaths();

    return {
      success: true,
      importedCount,
      skippedCount,
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Excel ဖိုင် ဖတ်ရှုရာတွင် အမှားဖြစ်ပွားပါသည်",
    };
  }
}
