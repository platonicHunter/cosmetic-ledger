"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createProductAction,
  updateProductAction,
  toggleArchiveProductAction,
  createStockInAction,
  deleteStockInAction,
  createStockAdjustmentAction,
  deleteStockAdjustmentAction,
} from "@/actions/stock.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import EntityCombobox from "@/components/shared/EntityCombobox";
import {
  ADJUSTMENT_REASONS,
  PRODUCT_UNITS,
  formatMMK,
  type AdjustmentReasonValue,
} from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import {
  Package,
  Plus,
  ArrowDownToLine,
  SlidersHorizontal,
  Search,
  AlertTriangle,
  Pencil,
  Archive,
  RotateCcw,
  Trash2,
  Loader2,
  TrendingUp,
  Calendar,
} from "lucide-react";

export type CategoryOption = {
  id: string;
  name: string;
};

export type ProductSummary = {
  id: string;
  name: string;
  unit: string;
  categoryId: string | null;
  categoryName: string | null;
  defaultCostPrice: number;
  defaultSellPrice: number;
  minStock: number;
  isArchived: boolean;
  createdAt: string;
  currentStock: number;
};

export type StockMovementLog = {
  id: string;
  kind: "STOCK_IN" | "ADJUSTMENT";
  date: string;
  productName: string;
  unit: string;
  quantity: number;
  unitCost?: number;
  totalCost?: number;
  supplierName?: string;
  reason?: string;
  note?: string | null;
};

type SupplierOption = {
  id: string;
  name: string;
  phone?: string | null;
};

export default function ProductsClient({
  products,
  categories,
  suppliers,
  recentLogs,
  todayISO,
}: {
  products: ProductSummary[];
  categories: CategoryOption[];
  suppliers: SupplierOption[];
  recentLogs: StockMovementLog[];
  todayISO: string;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"ACTIVE" | "LOW_STOCK" | "ARCHIVED">(
    "ACTIVE",
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [tab, setTab] = useState<"CATALOG" | "HISTORY">("CATALOG");
  const [isPending, startTransition] = useTransition();

  // Add / Edit Product Drawer
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductSummary | null>(
    null,
  );
  const [pName, setPName] = useState("");
  const [pUnit, setPUnit] = useState("pcs");
  const [pCategoryId, setPCategoryId] = useState("");
  const [pDate, setPDate] = useState(todayISO);
  const [pCost, setPCost] = useState("");
  const [pSell, setPSell] = useState("");
  const [pMinStock, setPMinStock] = useState("2");
  const [pOpeningStock, setPOpeningStock] = useState("0");

  // Stock-In Drawer
  const [stockInOpen, setStockInOpen] = useState(false);
  const [siProductId, setSiProductId] = useState("");
  const [siSupplierId, setSiSupplierId] = useState("");
  const [siDate, setSiDate] = useState(todayISO);
  const [siQty, setSiQty] = useState("1");
  const [siCost, setSiCost] = useState("");
  const [siNote, setSiNote] = useState("");
  const [siUpdateCost, setSiUpdateCost] = useState(true);

  // Adjustment Drawer
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjProductId, setAdjProductId] = useState("");
  const [adjDate, setAdjDate] = useState(todayISO);
  const [adjReason, setAdjReason] = useState<AdjustmentReasonValue>("DAMAGED");
  const [adjQty, setAdjQty] = useState("1");
  const [adjNote, setAdjNote] = useState("");

  const activeProducts = products.filter((p) => !p.isArchived);
  const lowStockCount = activeProducts.filter(
    (p) => p.currentStock <= p.minStock,
  ).length;
  const totalStockUnits = activeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.currentStock),
    0,
  );
  const totalStockValue = activeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.currentStock) * p.defaultCostPrice,
    0,
  );

  const visibleProducts = products.filter((p) => {
    if (filter === "ACTIVE" && p.isArchived) return false;
    if (filter === "LOW_STOCK" && (p.isArchived || p.currentStock > p.minStock))
      return false;
    if (filter === "ARCHIVED" && !p.isArchived) return false;
    if (categoryFilter === "UNCATEGORIZED" && p.categoryId) return false;
    if (
      categoryFilter !== "ALL" &&
      categoryFilter !== "UNCATEGORIZED" &&
      p.categoryId !== categoryFilter
    ) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.categoryName && p.categoryName.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const productOptions = activeProducts.map((p) => ({
    id: p.id,
    label: p.name,
    sublabel: p.categoryName || `Cost: ${formatMMK(p.defaultCostPrice)}`,
    badge: `Stock: ${p.currentStock} ${p.unit}`,
  }));

  const supplierOptions = suppliers.map((s) => ({
    id: s.id,
    label: s.name,
    sublabel: s.phone || undefined,
  }));

  const selectedSiProduct = activeProducts.find((p) => p.id === siProductId);
  const selectedAdjProduct = activeProducts.find((p) => p.id === adjProductId);

  function openNewProduct() {
    setEditingProduct(null);
    setPName("");
    setPUnit("pcs");
    setPCategoryId(categories[0]?.id ?? "");
    setPDate(todayISO);
    setPCost("");
    setPSell("");
    setPMinStock("2");
    setPOpeningStock("0");
    setProductDrawerOpen(true);
  }

  function openEditProduct(p: ProductSummary) {
    setEditingProduct(p);
    setPName(p.name);
    setPUnit(p.unit || "pcs");
    setPCategoryId(p.categoryId ?? "");
    setPCost(String(p.defaultCostPrice));
    setPSell(String(p.defaultSellPrice));
    setPMinStock(String(p.minStock));
    setProductDrawerOpen(true);
  }

  function openStockIn(preselectProductId?: string) {
    const target = activeProducts.find((p) => p.id === preselectProductId);
    setSiProductId(target?.id ?? activeProducts[0]?.id ?? "");
    setSiSupplierId(suppliers[0]?.id ?? "");
    setSiDate(todayISO);
    setSiQty("1");
    setSiCost(target ? String(target.defaultCostPrice) : "");
    setSiNote("");
    setSiUpdateCost(true);
    setStockInOpen(true);
  }

  function openAdjust(preselectProductId?: string) {
    setAdjProductId(preselectProductId ?? activeProducts[0]?.id ?? "");
    setAdjDate(todayISO);
    setAdjReason("DAMAGED");
    setAdjQty("1");
    setAdjNote("");
    setAdjustOpen(true);
  }

  function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        name: pName,
        unit: pUnit.trim() || "pcs",
        categoryId: pCategoryId || undefined,
        defaultCostPrice: Number(pCost),
        defaultSellPrice: Number(pSell),
        minStock: Number(pMinStock || 2),
      };
      const res = editingProduct
        ? await updateProductAction(editingProduct.id, payload)
        : await createProductAction({
            ...payload,
            date: pDate,
            openingStock: Number(pOpeningStock || 0),
          });

      if (res?.error) {
        toast.error(res.error);
      } else {
        setProductDrawerOpen(false);
        toast.success(
          editingProduct
            ? "Product updated successfully"
            : "Product created successfully",
        );
      }
    });
  }

  function handleSaveStockIn(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createStockInAction({
        supplierId: siSupplierId,
        productId: siProductId,
        date: siDate,
        quantity: Number(siQty),
        unitCost: Number(siCost),
        note: siNote,
        updateDefaultCost: siUpdateCost,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setStockInOpen(false);
        toast.success("Stock-in recorded and inventory updated");
      }
    });
  }

  function handleSaveAdjustment(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createStockAdjustmentAction({
        productId: adjProductId,
        date: adjDate,
        reason: adjReason,
        quantity: Number(adjQty),
        note: adjNote,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setAdjustOpen(false);
        toast.success("Stock adjustment recorded");
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Product Inventory
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Track live stock levels, purchase costs, and inventory adjustments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAdjust()}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-slate-200 border border-[#2C334D] hover:border-slate-400 rounded-2xl inline-flex items-center gap-1.5 transition-all"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            <span>Adjust Stock</span>
          </button>

          <button
            type="button"
            onClick={() => openStockIn()}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-emerald-300 border border-[#2C334D] hover:border-emerald-500/50 rounded-2xl inline-flex items-center gap-1.5 transition-all"
          >
            <ArrowDownToLine className="w-3.5 h-3.5 text-emerald-400" />
            <span>Stock In</span>
          </button>

          <button
            type="button"
            onClick={openNewProduct}
            className="px-4 py-2.5 text-xs font-semibold bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl shadow-lg shadow-rose-950/50 inline-flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Product</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#282F47] text-rose-400 hidden sm:block">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Active Products</p>
            <p className="text-lg sm:text-xl font-bold text-white mt-0.5">
              {activeProducts.length}{" "}
              <span className="text-xs font-normal text-slate-400">
                ({totalStockUnits} items)
              </span>
            </p>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 hidden sm:block">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Stock Valuation</p>
            <p className="font-mono text-base sm:text-lg font-bold text-emerald-300 mt-0.5">
              {formatMMK(totalStockValue)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setTab("CATALOG");
            setFilter(filter === "LOW_STOCK" ? "ACTIVE" : "LOW_STOCK");
          }}
          className={`text-left bg-[#171B2B] border rounded-2xl p-4 flex items-center gap-3.5 transition-all ${
            lowStockCount > 0
              ? "border-amber-500/50 hover:bg-[#1E2235]"
              : "border-[#2C334D]"
          }`}
        >
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 hidden sm:block">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Low Stock Alerts</p>
            <p
              className={`text-lg sm:text-xl font-bold mt-0.5 ${
                lowStockCount > 0 ? "text-amber-400" : "text-slate-200"
              }`}
            >
              {lowStockCount}
            </p>
          </div>
        </button>
      </div>

      {/* Mode Switcher & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up delay-150">
        <div className="inline-flex p-1 rounded-2xl bg-[#111420] border border-[#262C42] self-start">
          <button
            type="button"
            onClick={() => setTab("CATALOG")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              tab === "CATALOG"
                ? "bg-[#1D2338] text-white border border-[#343E60]"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Product Catalog ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("HISTORY")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              tab === "HISTORY"
                ? "bg-[#1D2338] text-white border border-[#343E60]"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Stock Movements ({recentLogs.length})
          </button>
        </div>

        {tab === "CATALOG" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="w-full pl-9 pr-3 py-2 bg-[#171B2B] border border-[#2C334D] rounded-xl text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
              />
            </div>

            {(["ACTIVE", "LOW_STOCK", "ARCHIVED"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  filter === f
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                    : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
                }`}
              >
                {f === "ACTIVE"
                  ? "Active"
                  : f === "LOW_STOCK"
                    ? "Low Stock"
                    : "Archived"}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Category Filter Strip */}
      {tab === "CATALOG" && categories.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 animate-fade-up delay-150">
          <button
            type="button"
            onClick={() => setCategoryFilter("ALL")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-all ${
              categoryFilter === "ALL"
                ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/45"
                : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
            }`}
          >
            All Categories
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-all ${
                categoryFilter === cat.id
                  ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/45"
                  : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
              }`}
            >
              {cat.name}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setCategoryFilter("UNCATEGORIZED")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-all ${
              categoryFilter === "UNCATEGORIZED"
                ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/45"
                : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
            }`}
          >
            Uncategorized
          </button>
        </div>
      )}

      {/* TAB 1: Product Cards */}
      {tab === "CATALOG" && (
        <div className="space-y-3 animate-fade-up delay-225">
          {visibleProducts.length === 0 ? (
            <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
              <p className="text-sm text-slate-400">
                No products match your current filter.
              </p>
            </div>
          ) : (
            visibleProducts.map((p) => {
              const isLow = !p.isArchived && p.currentStock <= p.minStock;
              const unitProfit = p.defaultSellPrice - p.defaultCostPrice;

              return (
                <div
                  key={p.id}
                  className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/50 rounded-3xl p-4 sm:p-5 transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-base text-white">
                        {p.name}
                      </h3>
                      {p.categoryName && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/35">
                          {p.categoryName}
                        </span>
                      )}
                      <span
                        className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                          p.currentStock <= 0
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : isLow
                              ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                              : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                        }`}
                      >
                        Stock: {p.currentStock} {p.unit}
                      </span>
                      {isLow && (
                        <span className="text-[11px] font-semibold text-amber-300">
                          (Min: {p.minStock} {p.unit})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <Calendar className="w-3.5 h-3.5 text-rose-400" />
                        {formatDateShort(p.createdAt)}
                      </span>
                      <span>
                        Cost / {p.unit}:{" "}
                        <strong className="font-mono text-slate-200">
                          {formatMMK(p.defaultCostPrice)}
                        </strong>
                      </span>
                      <span>
                        Sell / {p.unit}:{" "}
                        <strong className="font-mono text-slate-200">
                          {formatMMK(p.defaultSellPrice)}
                        </strong>
                      </span>
                      <span>
                        Margin:{" "}
                        <strong
                          className={`font-mono ${
                            unitProfit >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }`}
                        >
                          {unitProfit >= 0 ? "+" : ""}
                          {formatMMK(unitProfit)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                    {!p.isArchived && (
                      <>
                        <button
                          type="button"
                          onClick={() => openStockIn(p.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
                        >
                          + Stock In
                        </button>
                        <button
                          type="button"
                          onClick={() => openAdjust(p.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-300 border border-[#2C334D] transition-colors"
                        >
                          Adjust
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className="p-2 rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
                      title="Edit Product"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await toggleArchiveProductAction(p.id);
                          if (res?.error) toast.error(res.error);
                          else
                            toast.success(
                              p.isArchived
                                ? "Product restored"
                                : "Product archived",
                            );
                        })
                      }
                      className="p-2 rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-300 hover:text-amber-300 border border-[#2C334D] transition-colors"
                      title={
                        p.isArchived ? "Restore Product" : "Archive Product"
                      }
                    >
                      {p.isArchived ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: Recent Stock Movements */}
      {tab === "HISTORY" && (
        <div className="space-y-2.5 animate-fade-up">
          {recentLogs.length === 0 ? (
            <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
              <p className="text-sm text-slate-400">
                No stock movements recorded yet.
              </p>
            </div>
          ) : (
            recentLogs.map((log) => (
              <div
                key={`${log.kind}-${log.id}`}
                className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                        log.kind === "STOCK_IN"
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/35"
                      }`}
                    >
                      {log.kind === "STOCK_IN" ? "STOCK IN" : log.reason}
                    </span>
                    <span className="font-semibold text-sm text-white">
                      {log.productName}
                    </span>
                    <span
                      className={`font-mono text-xs font-bold ${
                        log.quantity >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {log.quantity >= 0 ? `+${log.quantity}` : log.quantity}{" "}
                      {log.unit}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-rose-400" />
                    <span>{formatDateShort(log.date)}</span>
                    {log.supplierName ? ` • Supplier: ${log.supplierName}` : ""}
                    {log.totalCost !== undefined
                      ? ` • Total: ${formatMMK(log.totalCost)}`
                      : ""}
                    {log.note ? ` • ${log.note}` : ""}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    if (!confirm("Void this stock entry?")) return;
                    startTransition(async () => {
                      const res =
                        log.kind === "STOCK_IN"
                          ? await deleteStockInAction(log.id)
                          : await deleteStockAdjustmentAction(log.id);
                      if (res?.error) toast.error(res.error);
                      else toast.success("Stock entry voided");
                    });
                  }}
                  className="p-2 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 border border-transparent hover:border-rose-500/35 transition-colors"
                  title="Delete Entry"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Drawer 1: Add / Edit Product */}
      <BottomDrawer
        open={productDrawerOpen}
        onClose={() => setProductDrawerOpen(false)}
        title={editingProduct ? "Edit Product" : "Add New Product"}
        subtitle="Set product name, unit (pcs/box/bottle), category, and prices"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Product Name &amp; Shade
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Matte Velvet Lip Tint #03"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Unit (ရေတွက်ပုံ)
              </label>
              <input
                type="text"
                list="product-unit-options"
                required
                placeholder="pcs / box / ဗူး"
                value={pUnit}
                onChange={(e) => setPUnit(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
              <datalist id="product-unit-options">
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
          </div>

          <div
            className={`grid ${
              editingProduct ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
            } gap-3`}
          >
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={pCategoryId}
                onChange={(e) => setPCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 h-10 focus:outline-none focus:border-rose-500"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {!editingProduct && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Date Added
                </label>
                <DatePicker value={pDate} onChange={setPDate} />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Cost Price / {pUnit || "unit"}
              </label>
              <input
                type="number"
                required
                min={0}
                placeholder="8500"
                value={pCost}
                onChange={(e) => setPCost(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Sell Price / {pUnit || "unit"}
              </label>
              <input
                type="number"
                required
                min={0}
                placeholder="12000"
                value={pSell}
                onChange={(e) => setPSell(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Low Stock Alert ({pUnit || "unit"})
              </label>
              <input
                type="number"
                required
                min={0}
                value={pMinStock}
                onChange={(e) => setPMinStock(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            {!editingProduct && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Opening Stock ({pUnit || "unit"})
                </label>
                <input
                  type="number"
                  min={0}
                  value={pOpeningStock}
                  onChange={(e) => setPOpeningStock(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white font-semibold rounded-2xl border border-rose-400/30 transition-all"
          >
            {editingProduct ? "Update Product" : "Save Product"}
          </button>
        </form>
      </BottomDrawer>

      {/* Drawer 2: Record Supplier Stock-In */}
      <BottomDrawer
        open={stockInOpen}
        onClose={() => setStockInOpen(false)}
        title="Record Stock In (Purchase)"
        subtitle="Adds inventory stock and records supplier purchase balance"
      >
        <form onSubmit={handleSaveStockIn} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Product
            </label>
            <EntityCombobox
              options={productOptions}
              value={siProductId}
              onChange={(id) => {
                setSiProductId(id);
                const found = activeProducts.find((p) => p.id === id);
                if (found) setSiCost(String(found.defaultCostPrice));
              }}
              placeholder="Select product..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Supplier
            </label>
            <EntityCombobox
              options={supplierOptions}
              value={siSupplierId}
              onChange={setSiSupplierId}
              placeholder="Select supplier..."
              emptyText="No suppliers yet — add one in Suppliers first"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Purchase Date
            </label>
            <DatePicker value={siDate} onChange={setSiDate} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Quantity ({selectedSiProduct?.unit || "pcs"})
              </label>
              <input
                type="number"
                required
                min={1}
                value={siQty}
                onChange={(e) => setSiQty(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Unit Cost (MMK)
              </label>
              <input
                type="number"
                required
                min={0}
                value={siCost}
                onChange={(e) => setSiCost(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#0E111B] border border-[#2B324B] text-xs">
            <span className="text-slate-400">Total Purchase Cost</span>
            <span className="font-mono font-bold text-sm text-emerald-300">
              {formatMMK((Number(siQty) || 0) * (Number(siCost) || 0))}
            </span>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={siUpdateCost}
              onChange={(e) => setSiUpdateCost(e.target.checked)}
              className="rounded border-[#2B324B] bg-[#0E111B] text-rose-600"
            />
            <span>
              Update product&apos;s default cost price to this unit cost
            </span>
          </label>

          <input
            type="text"
            placeholder="Optional note (e.g. Batch #12, Box of 24)"
            value={siNote}
            onChange={(e) => setSiNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
          />

          <button
            type="submit"
            disabled={isPending || !siProductId || !siSupplierId}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold rounded-2xl transition-all"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
            ) : (
              "Confirm Stock In"
            )}
          </button>
        </form>
      </BottomDrawer>

      {/* Drawer 3: Stock Adjustment */}
      <BottomDrawer
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Stock Adjustment"
        subtitle="Log damaged, expired, self-use, gift, or return quantities"
      >
        <form onSubmit={handleSaveAdjustment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Product
            </label>
            <EntityCombobox
              options={productOptions}
              value={adjProductId}
              onChange={setAdjProductId}
              placeholder="Select product..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Adjustment Reason
            </label>
            <select
              value={adjReason}
              onChange={(e) =>
                setAdjReason(e.target.value as AdjustmentReasonValue)
              }
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            >
              {ADJUSTMENT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Date
              </label>
              <DatePicker value={adjDate} onChange={setAdjDate} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Quantity ({selectedAdjProduct?.unit || "pcs"})
              </label>
              <input
                type="number"
                required
                min={1}
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <input
            type="text"
            placeholder="Reason note (optional)"
            value={adjNote}
            onChange={(e) => setAdjNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
          />

          <button
            type="submit"
            disabled={isPending || !adjProductId}
            className="w-full py-3 bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white font-semibold rounded-2xl transition-all"
          >
            Save Adjustment
          </button>
        </form>
      </BottomDrawer>
    </div>
  );
}
