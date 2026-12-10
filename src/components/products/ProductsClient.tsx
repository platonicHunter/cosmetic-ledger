"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createProductAction,
  updateProductAction,
  toggleArchiveProductAction,
  deleteProductAction,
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
  ADJUSTMENT_REASONS,
  PRODUCT_UNITS,
} from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import {
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  ArrowDownToLine,
  Pencil,
  Archive,
  RotateCcw,
  Trash2,
  TrendingUp,
  Calendar,
} from "lucide-react";

export type ProductRow = {
  id: string;
  name: string;
  unit: string;
  categoryId: string | null;
  categoryName: string | null;
  unit: string;
  defaultCostPrice: number;
  defaultSellPrice: number;
  minStock: number;
  isArchived: boolean;
  createdAt: string;
  currentStock: number;
  linkedCount?: number;
};

export type StockMovementRow = {
  id: string;
  kind: "STOCK_IN" | "ADJUSTMENT";
  date: string;
  createdAt: string;
  productName: string;
  unit: string;
  quantity: number;
  reason: string;
  supplierName: string | null;
  unitCost: number | null;
  note: string | null;
};

type CategoryOption = { id: string; name: string };
type SupplierOption = { id: string; name: string };
type AdjustmentReasonValue = (typeof ADJUSTMENT_REASONS)[number]["value"];

export default function ProductsClient({
  products,
  categories,
  suppliers,
  movements,
  todayISO,
}: {
  products: ProductRow[];
  categories: CategoryOption[];
  suppliers: SupplierOption[];
  movements: StockMovementRow[];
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

  // Edit Product Drawer
  const [editTarget, setEditTarget] = useState<ProductRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editUnit, setEditUnit] = useState("pcs");
  const [editCost, setEditCost] = useState("");
  const [editSell, setEditSell] = useState("");
  const [editMinStock, setEditMinStock] = useState("2");

  // Delete Confirmation Drawer (for unlinked archived products)
  const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);

  // Stock In Drawer
  const [stockInOpen, setStockInOpen] = useState(false);
  const [siSupplierId, setSiSupplierId] = useState("");
  const [siProductId, setSiProductId] = useState("");
  const [siDate, setSiDate] = useState(todayISO);
  const [siQty, setSiQty] = useState("1");
  const [siUnitCost, setSiUnitCost] = useState("");
  const [siNote, setSiNote] = useState("");
  const [siUpdateCost, setSiUpdateCost] = useState(true);

  // Adjust Stock Drawer
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjProductId, setAdjProductId] = useState("");
  const [adjDate, setAdjDate] = useState(todayISO);
  const [adjReason, setAdjReason] = useState<AdjustmentReasonValue>("DAMAGED");
  const [adjQty, setAdjQty] = useState("1");
  const [adjNote, setAdjNote] = useState("");

  const activeProducts = products.filter((p) => !p.isArchived);
  const totalUnits = activeProducts.reduce(
    (s, p) => s + Math.max(0, p.currentStock),
    0
  );
  const totalValuation = activeProducts.reduce(
    (s, p) => s + Math.max(0, p.currentStock) * p.defaultCostPrice,
    0
  );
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
    if (statusFilter === "ARCHIVED") {
      if (!p.isArchived) return false;
    } else {
      if (p.isArchived) return false;
      if (statusFilter === "LOW" && p.currentStock > p.minStock) return false;
    }

    if (categoryFilter === "UNCATEGORIZED") {
      if (p.categoryId !== null) return false;
    } else if (categoryFilter !== "ALL") {
      if (p.categoryId !== categoryFilter) return false;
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

  const activeProductOptions = activeProducts.map((p) => ({
    id: p.id,
    label: p.name,
    sublabel: p.categoryName || `Cost: ${formatMMK(p.defaultCostPrice)}`,
    badge: `Stock: ${p.currentStock} ${p.unit}`,
  }));

  const supplierOptions = suppliers.map((s) => ({
    id: s.id,
    label: s.name,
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

  function handleUpdateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    startTransition(async () => {
      const res = await updateProductAction(editTarget.id, {
        name: editName,
        categoryId: editCategoryId || undefined,
        unit: editUnit,
        defaultCostPrice: Number(editCost),
        defaultSellPrice: Number(editSell),
        minStock: Number(editMinStock || 0),
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setEditTarget(null);
        toast.success("Product updated");
      }
    });
  }

  function handleStockIn(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createStockInAction({
        supplierId: siSupplierId,
        productId: siProductId,
        date: siDate,
        quantity: Number(siQty),
        unitCost: Number(siUnitCost),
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

  function handleAdjustment(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createStockAdjustmentAction({
        productId: adjProductId,
        date: adjDate,
        quantity: Number(adjQty),
        reason: adjReason,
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
      {/* Header */}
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
            onClick={() => {
              setAdjProductId(activeProducts[0]?.id ?? "");
              setAdjDate(todayISO);
              setAdjReason("DAMAGED");
              setAdjQty("1");
              setAdjNote("");
              setAdjOpen(true);
            }}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-slate-200 border border-[#2C334D] rounded-2xl inline-flex items-center gap-1.5 transition-all"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            <span>Adjust Stock</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const firstProd = activeProducts[0];
              setSiSupplierId(suppliers[0]?.id ?? "");
              setSiProductId(firstProd?.id ?? "");
              setSiUnitCost(
                firstProd ? String(firstProd.defaultCostPrice) : ""
              );
              setSiDate(todayISO);
              setSiQty("1");
              setSiNote("");
              setStockInOpen(true);
            }}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-emerald-300 border border-emerald-500/35 rounded-2xl inline-flex items-center gap-1.5 transition-all"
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

      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#282F47] text-rose-400 hidden sm:block">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Active Products</p>
            <p className="text-xl font-bold text-white mt-0.5">
              {activeProducts.length}{" "}
              <span className="text-xs font-normal text-slate-400">
                ({totalStockUnits} items)
              </span>
            </p>
          </div>
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Stock Valuation</p>
            <p className="font-mono text-xl font-bold text-emerald-300 mt-0.5">
              {formatMMK(totalValuation)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setTab("CATALOG");
            setStatusFilter(statusFilter === "LOW" ? "ACTIVE" : "LOW");
          }}
          className={`text-left bg-[#171B2B] border rounded-2xl p-4 flex items-center gap-3.5 transition-all ${
            statusFilter === "LOW"
              ? "border-amber-400 bg-[#1E2336]"
              : "border-[#2C334D] hover:border-amber-500/45"
          }`}
        >
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Low Stock Alerts</p>
            <p className="text-xl font-bold text-amber-300 mt-0.5">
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
          )}
        </div>

        {/* Category Filter Pills */}
        {tab === "CATALOG" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                categoryFilter === "ALL"
                  ? "bg-indigo-500/20 text-indigo-200 border-indigo-500/45"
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
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                  categoryFilter === cat.id
                    ? "bg-indigo-500/20 text-indigo-200 border-indigo-500/45"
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
            <button
              type="button"
              onClick={() => setCategoryFilter("UNCATEGORIZED")}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                categoryFilter === "UNCATEGORIZED"
                  ? "bg-indigo-500/20 text-indigo-200 border-indigo-500/45"
                  : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
              }`}
            >
              Uncategorized
            </button>
          </div>
        )}
      </div>

      {/* Content Area */}
      {tab === "CATALOG" ? (
        <div className="space-y-2.5 animate-fade-up delay-225">
          {visibleProducts.length === 0 ? (
            <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
              <p className="text-sm text-slate-400">
                No products match your current filter.
              </p>
            </div>
          ) : (
            visibleProducts.map((p) => {
              const margin = p.defaultSellPrice - p.defaultCostPrice;
              const linkedCount = p.linkedCount ?? 0;
              const canPermanentDelete = p.isArchived && linkedCount === 0;

              return (
                <div
                  key={p.id}
                  className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] rounded-2xl p-4 flex items-center justify-between gap-3 transition-all"
                >
                  <div className="space-y-1.5 min-w-0">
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
                        className={`font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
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
                          {margin >= 0 ? "+" : ""}
                          {formatMMK(margin)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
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

                    {/* Permanent Delete Button (Visible only in Archived tab) */}
                    {p.isArchived && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (!canPermanentDelete) {
                            toast.error(
                              `ဤပစ္စည်းတွင် ချိတ်ဆက်ထားသော မှတ်တမ်း (${linkedCount}) ခု ရှိနေသဖြင့် အပြီးဖျက်၍မရပါ`
                            );
                            return;
                          }
                          setDeleteTarget(p);
                        }}
                        className={`p-2 rounded-xl border transition-colors ${
                          canPermanentDelete
                            ? "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/40"
                            : "bg-[#0F121D] text-slate-500 border-[#2C334D] opacity-50 cursor-not-allowed"
                        }`}
                        title={
                          canPermanentDelete
                            ? "Permanently Delete Unused Product"
                            : `Cannot delete (${linkedCount} linked records)`
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Stock Movements Tab */
        <div className="space-y-2.5 animate-fade-up delay-225">
          {movements.length === 0 ? (
            <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
              <p className="text-sm text-slate-400">
                No stock-in or adjustment movements recorded yet.
              </p>
            </div>
          ) : (
            movements.map((m) => (
              <div
                key={`${m.kind}-${m.id}`}
                className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                        m.quantity >= 0
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                          : "bg-rose-500/15 text-rose-300 border-rose-500/35"
                      }`}
                    >
                      {m.reason}
                    </span>
                    <span className="font-bold text-sm text-white">
                      {m.productName}
                    </span>
                    <span
                      className={`font-mono text-xs font-bold ${
                        m.quantity >= 0 ? "text-emerald-300" : "text-rose-300"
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
                    if (!confirm("Void this stock movement record?")) return;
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

      {/* New Product Drawer */}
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

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Cost Price / {pUnit || "unit"}
              </label>
              <input
                type="number"
                required
                min={0}
                value={editCost}
                onChange={(e) => setEditCost(e.target.value)}
                className="w-full px-3 py-2 bg-[#0E111B] border border-[#2B324B] rounded-xl font-mono text-sm text-slate-100"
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
                value={editSell}
                onChange={(e) => setEditSell(e.target.value)}
                className="w-full px-3 py-2 bg-[#0E111B] border border-[#2B324B] rounded-xl font-mono text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Low Stock Alert ({pUnit || "unit"})
              </label>
              <input
                type="number"
                min={0}
                value={editMinStock}
                onChange={(e) => setEditMinStock(e.target.value)}
                className="w-full px-3 py-2 bg-[#0E111B] border border-[#2B324B] rounded-xl font-mono text-sm text-slate-100"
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
            Save Changes
          </button>
        </form>
      </BottomDrawer>

      {/* Permanent Delete Unused Product Drawer */}
      <BottomDrawer
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget ? `Delete Product — ${deleteTarget.name}` : ""}
        subtitle="Only unused archived products with zero sales or stock history can be deleted"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 space-y-1">
              <p className="font-bold text-rose-300">
                Confirm Permanent Removal
              </p>
              <p>
                <strong>{deleteTarget.name}</strong> has no sales, purchase, or
                stock adjustment records linked to it and will be permanently
                removed from your catalog.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="py-2.5 rounded-2xl bg-[#0E111B] text-slate-300 border border-[#2B324B] text-sm font-semibold"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await deleteProductAction(deleteTarget.id);
                    if (res?.error) {
                      toast.error(res.error);
                    } else {
                      toast.success(`Deleted "${deleteTarget.name}"`);
                      setDeleteTarget(null);
                    }
                  });
                }}
                className="py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold"
              >
                Permanently Delete
              </button>
            </div>
          </div>
        )}
      </BottomDrawer>

      {/* Stock In Drawer */}
      <BottomDrawer
        open={stockInOpen}
        onClose={() => setStockInOpen(false)}
        title="Record Stock Purchase (Stock-In)"
      >
        <form onSubmit={handleStockIn} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Supplier
              </label>
              <EntityCombobox
                options={supplierOptions}
                value={siSupplierId}
                onChange={setSiSupplierId}
                placeholder="Select supplier..."
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Product
              </label>
              <EntityCombobox
                options={activeProductOptions}
                value={siProductId}
                onChange={(id) => {
                  setSiProductId(id);
                  const found = activeProducts.find((p) => p.id === id);
                  if (found) setSiUnitCost(String(found.defaultCostPrice));
                }}
                placeholder="Select product..."
              />
            </div>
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

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={siUpdateCost}
              onChange={(e) => setSiUpdateCost(e.target.checked)}
              className="rounded border-slate-600"
            />
            <span>
              Update product&apos;s default cost price to this unit cost
            </span>
          </label>

          <input
            type="text"
            placeholder="Note (optional)"
            value={siNote}
            onChange={(e) => setSiNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-2xl"
          >
            Save Stock-In
          </button>
        </form>
      </BottomDrawer>

      {/* Adjust Stock Drawer */}
      <BottomDrawer
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Adjust Stock Level"
      >
        <form onSubmit={handleAdjustment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Product
            </label>
            <EntityCombobox
              options={activeProductOptions}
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
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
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
