export type ProductRow = {
  id: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  barcode: string | null;
  unit: string;
  defaultCostPrice: number;
  defaultSellPrice: number;
  wholesalePrice: number | null;
  wholesaleMinQty: number | null;
  expiryDate: string | null;
  minStock: number;
  isArchived: boolean;
  currentStock: number;
  stockValue: number;
};

export type StockMovementRow = {
  id: string;
  kind: "STOCK_IN" | "ADJUSTMENT";
  date: string;
  createdAt: string;
  productName: string;
  unit: string;
  quantity: number;
  unitCost: number | null;
  totalCost: number | null;
  reason: string;
  supplierName: string | null;
  note: string | null;
};

export type CategoryOption = {
  id: string;
  name: string;
  isOwn?: boolean;
};

export type SupplierOption = {
  id: string;
  name: string;
  phone: string | null;
};

export function getDaysUntil(fromISO: string, toISO: string): number {
  const a = Date.parse(`${fromISO}T00:00:00Z`);
  const b = Date.parse(`${toISO}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}
