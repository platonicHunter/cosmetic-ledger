"use client";

import { useState, useTransition, useRef, useEffect } from "react";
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
  downloadProductImportTemplateAction,
  bulkImportProductsAction,
} from "@/actions/stock.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import EntityCombobox from "@/components/shared/EntityCombobox";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatMMK } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import {
  Package,
  Plus,
  ArrowDownToLine,
  SlidersHorizontal,
  Search,
  Pencil,
  Archive,
  RotateCcw,
  Trash2,
  AlertTriangle,
  Calculator,
  ChevronDown,
  Check,
  FileSpreadsheet,
  Download,
  Upload,
} from "lucide-react";

export type ProductRow = {
  id: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  unit: string;
  defaultCostPrice: number;
  defaultSellPrice: number;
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

type CategoryOption = { id: string; name: string };
type SupplierOption = { id: string; name: string; phone: string | null };

const UNIT_PRESETS = [
  { value: "pcs", label: "pcs (ခု)" },
  { value: "bottle", label: "bottle (ပုလင်း)" },
  { value: "box", label: "box (ဘူး / သေတ္တာ)" },
  { value: "pack", label: "pack (ထုပ်)" },
  { value: "tube", label: "tube (တောင့်)" },
  { value: "jar", label: "jar (ဘူးဝိုင်း)" },
  { value: "set", label: "set (စုံ)" },
  { value: "bag", label: "bag (အိတ်)" },
  { value: "can", label: "can (သံဘူး)" },
  { value: "strip", label: "strip (ကတ်)" },
  { value: "kg", label: "kg (ကီလို)" },
  { value: "ml", label: "ml (မီလီလီတာ)" },
];

function UnitDropdownInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = value.trim()
    ? UNIT_PRESETS.filter(
        (u) =>
          u.value.toLowerCase().includes(value.trim().toLowerCase()) ||
          u.label.toLowerCase().includes(value.trim().toLowerCase()),
      )
    : UNIT_PRESETS;

  const listToShow = filtered.length > 0 ? filtered : UNIT_PRESETS;

  return (
    <div ref={boxRef} className="relative">
      <div className="relative flex items-center">
        <input
          type="text"
          required
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder="pcs / bottle / box"
          className="w-full h-10 pl-3.5 pr-9 rounded-2xl bg-[#0E111B] border border-[#2B324B] focus:border-rose-500 focus:outline-none text-sm text-slate-100"
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle unit list"
          className="absolute right-2 p-1.5 rounded-xl text-slate-400 hover:text-white"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${
              open ? "rotate-180 text-rose-400" : ""
            }`}
          />
        </button>
      </div>

      {open && (
        <div className="absolute right-0 z-50 mt-1.5 w-52 max-h-56 overflow-y-auto rounded-2xl bg-[#171B2B] border border-[#323B59] shadow-2xl p-1.5 space-y-0.5">
          {listToShow.map((item) => {
            const isSelected =
              value.trim().toLowerCase() === item.value.toLowerCase();
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs font-medium transition-colors ${
                  isSelected
                    ? "bg-rose-500/20 text-rose-200 border border-rose-500/40"
                    : "text-slate-200 hover:bg-[#22283E]"
                }`}
              >
                <span>{item.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-rose-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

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
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState<"ACTIVE" | "LOW" | "ARCHIVED">(
    "ACTIVE",
  );
  const [isPending, startTransition] = useTransition();

  // Add / Edit Product Drawer
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [pName, setPName] = useState("");
  const [pCategoryId, setPCategoryId] = useState("");
  const [pUnit, setPUnit] = useState("pcs");
  const [pCost, setPCost] = useState("");
  const [pSell, setPSell] = useState("");
  const [pMinStock, setPMinStock] = useState("2");
  const [pOpeningStock, setPOpeningStock] = useState("0");
  const [pOpeningDate, setPOpeningDate] = useState(todayISO);

  // Stock-In Drawer (with WAC)
  const [stockInOpen, setStockInOpen] = useState(false);
  const [siSupplierId, setSiSupplierId] = useState("");
  const [siProductId, setSiProductId] = useState("");
  const [siDate, setSiDate] = useState(todayISO);
  const [siQty, setSiQty] = useState("1");
  const [siUnitCost, setSiUnitCost] = useState("");
  const [siCostMode, setSiCostMode] = useState<"WAC" | "LATEST" | "KEEP">(
    "WAC",
  );
  const [siNote, setSiNote] = useState("");

  // Stock Adjustment Drawer
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjProductId, setAdjProductId] = useState("");
  const [adjDate, setAdjDate] = useState(todayISO);
  const [adjReason, setAdjReason] = useState<
    "DAMAGED" | "EXPIRED" | "INTERNAL_USE" | "CORRECTION"
  >("DAMAGED");
  const [adjDirection, setAdjDirection] = useState<"MINUS" | "PLUS">("MINUS");
  const [adjQty, setAdjQty] = useState("1");
  const [adjNote, setAdjNote] = useState("");

  // Bulk Excel Import Drawer
  const [importOpen, setImportOpen] = useState(false);
  const [importDate, setImportDate] = useState(todayISO);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [downloadingTpl, setDownloadingTpl] = useState(false);

  const activeProducts = products.filter((p) => !p.isArchived);
  const lowStockProducts = activeProducts.filter(
    (p) => p.currentStock <= p.minStock,
  );
  const totalValuation = activeProducts.reduce((s, p) => s + p.stockValue, 0);

  const filteredProducts = products.filter((p) => {
    if (stockFilter === "ARCHIVED") {
      if (!p.isArchived) return false;
    } else {
      if (p.isArchived) return false;
      if (stockFilter === "LOW" && p.currentStock > p.minStock) return false;
    }

    if (categoryFilter !== "ALL" && p.categoryId !== categoryFilter) {
      return false;
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.categoryName ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const productOptions = activeProducts.map((p) => ({
    id: p.id,
    label: p.name,
    sublabel: `Cost: ${formatMMK(p.defaultCostPrice)}`,
    badge: `Stock: ${p.currentStock} ${p.unit}`,
  }));

  const supplierOptions = suppliers.map((s) => ({
    id: s.id,
    label: s.name,
    sublabel: s.phone || undefined,
  }));

  function openNewProduct() {
    setEditingProduct(null);
    setPName("");
    setPCategoryId(categories[0]?.id ?? "");
    setPUnit("pcs");
    setPCost("");
    setPSell("");
    setPMinStock("2");
    setPOpeningStock("0");
    setPOpeningDate(todayISO);
    setProductDrawerOpen(true);
  }

  function openEditProduct(p: ProductRow) {
    setEditingProduct(p);
    setPName(p.name);
    setPCategoryId(p.categoryId ?? "");
    setPUnit(p.unit || "pcs");
    setPCost(String(p.defaultCostPrice));
    setPSell(String(p.defaultSellPrice));
    setPMinStock(String(p.minStock));
    setProductDrawerOpen(true);
  }

  function openStockIn(preselectProductId?: string) {
    const target =
      activeProducts.find((p) => p.id === preselectProductId) ??
      activeProducts[0];
    setSiSupplierId(suppliers[0]?.id ?? "");
    setSiProductId(target?.id ?? "");
    setSiDate(todayISO);
    setSiQty("1");
    setSiUnitCost(target ? String(target.defaultCostPrice) : "");
    setSiCostMode("WAC");
    setSiNote("");
    setStockInOpen(true);
  }

  function openAdjustment(preselectProductId?: string) {
    const target =
      activeProducts.find((p) => p.id === preselectProductId) ??
      activeProducts[0];
    setAdjProductId(target?.id ?? "");
    setAdjDate(todayISO);
    setAdjReason("DAMAGED");
    setAdjDirection("MINUS");
    setAdjQty("1");
    setAdjNote("");
    setAdjOpen(true);
  }

  function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      if (editingProduct) {
        const res = await updateProductAction(editingProduct.id, {
          name: pName,
          categoryId: pCategoryId || undefined,
          unit: pUnit,
          defaultCostPrice: Number(pCost || 0),
          defaultSellPrice: Number(pSell || 0),
          minStock: Number(pMinStock || 0),
        });
        if (res?.error) toast.error(res.error);
        else {
          setProductDrawerOpen(false);
          toast.success("Product updated");
        }
      } else {
        const res = await createProductAction({
          name: pName,
          categoryId: pCategoryId || undefined,
          unit: pUnit,
          date: pOpeningDate,
          defaultCostPrice: Number(pCost || 0),
          defaultSellPrice: Number(pSell || 0),
          minStock: Number(pMinStock || 0),
          openingStock: Number(pOpeningStock || 0),
        });
        if (res?.error) toast.error(res.error);
        else {
          setProductDrawerOpen(false);
          toast.success("Product added");
        }
      }
    });
  }

  function handleSaveStockIn(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      const res = await createStockInAction({
        supplierId: siSupplierId,
        productId: siProductId,
        date: siDate,
        quantity: Number(siQty),
        unitCost: Number(siUnitCost || 0),
        costMode: siCostMode,
        note: siNote,
      });
      if (res?.error) toast.error(res.error);
      else {
        setStockInOpen(false);
        toast.success(
          siCostMode === "WAC"
            ? "Stock added & Weighted Average Cost updated"
            : "Stock-In recorded",
        );
      }
    });
  }

  function handleSaveAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    const rawQty = Math.abs(Number(adjQty) || 0);
    const signedQty =
      adjReason === "CORRECTION" && adjDirection === "PLUS" ? rawQty : -rawQty;

    startTransition(async () => {
      const res = await createStockAdjustmentAction({
        productId: adjProductId,
        date: adjDate,
        quantity: signedQty,
        reason: adjReason,
        note: adjNote,
      });
      if (res?.error) toast.error(res.error);
      else {
        setAdjOpen(false);
        toast.success("Stock adjustment saved");
      }
    });
  }

  async function handleDownloadTemplate() {
    if (downloadingTpl) return;
    setDownloadingTpl(true);
    try {
      const res = await downloadProductImportTemplateAction();
      const bytes = Uint8Array.from(atob(res.base64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Template ဒေါင်းလုဒ်ဆွဲမရပါ");
    } finally {
      setDownloadingTpl(false);
    }
  }

  async function handleBulkImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!importFile || isPending) return;

    const buf = await importFile.arrayBuffer();
    let binary = "";
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);

    startTransition(async () => {
      const res = await bulkImportProductsAction({
        base64,
        openingDate: importDate,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
      } else if ("importedCount" in res) {
        const skipped = res.skippedCount ?? 0;
        setImportOpen(false);
        setImportFile(null);
        toast.success(
         `ပစ္စည်း ${res.importedCount} မျိုး ထည့်သွင်းပြီးပါပြီ${
            skipped > 0 ? ` (ရှိပြီးသား ${skipped} ခု ကျော်ခဲ့သည်)` : ""
          }`,
        );
      }
    });
  }

  // WAC Live Calculation Preview
  const selectedStockInProduct = activeProducts.find(
    (p) => p.id === siProductId,
  );
  const parsedSiQty = Math.max(0, Number(siQty) || 0);
  const parsedSiCost = Math.max(0, Number(siUnitCost) || 0);
  const oldStockForWac = Math.max(0, selectedStockInProduct?.currentStock ?? 0);
  const oldCostForWac = selectedStockInProduct?.defaultCostPrice ?? 0;
  const computedWacCost =
    oldStockForWac + parsedSiQty > 0
      ? Math.round(
          (oldStockForWac * oldCostForWac + parsedSiQty * parsedSiCost) /
            (oldStockForWac + parsedSiQty),
        )
      : parsedSiCost;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Header & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Products &amp; Inventory
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Manage stock levels, Weighted Average Cost (WAC), and stock
            movements
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={() => openStockIn()}
            className="rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm"
          >
            <ArrowDownToLine className="w-4 h-4 mr-1.5" />
            Stock In
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => openAdjustment()}
            className="rounded-2xl bg-[#171B2B] hover:bg-[#232940] text-slate-200 border-[#2C334D] text-xs sm:text-sm"
          >
            <SlidersHorizontal className="w-4 h-4 mr-1.5 text-amber-400" />
            Adjust
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setImportDate(todayISO);
              setImportFile(null);
              setImportOpen(true);
            }}
            className="rounded-2xl bg-[#171B2B] hover:bg-[#232940] text-sky-300 border-[#2C334D] text-xs sm:text-sm"
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5" />
            Import Excel
          </Button>

          <Button
            type="button"
            onClick={openNewProduct}
            className="rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Product
          </Button>
        </div>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-3 gap-3 animate-fade-up delay-75">
        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs text-slate-400">
              Active Items
            </p>
            <p className="font-mono text-base sm:text-xl font-bold text-white mt-1">
              {activeProducts.length}
            </p>
          </CardContent>
        </Card>

        <button
          type="button"
          onClick={() =>
            setStockFilter(stockFilter === "LOW" ? "ACTIVE" : "LOW")
          }
          className={`text-left bg-[#171B2B] border rounded-2xl transition-all ${
            stockFilter === "LOW"
              ? "border-amber-400 bg-[#1E2336]"
              : lowStockProducts.length > 0
                ? "border-amber-500/45"
                : "border-[#2C334D]"
          }`}
        >
          <div className="p-3.5 sm:p-4">
            <div className="flex items-center gap-1 text-[11px] sm:text-xs text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Low Stock</span>
            </div>
            <p className="font-mono text-base sm:text-xl font-bold text-amber-300 mt-1">
              {lowStockProducts.length}
            </p>
          </div>
        </button>

        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs text-slate-400">
              Stock Value (WAC)
            </p>
            <p className="font-mono text-sm sm:text-xl font-bold text-emerald-300 mt-1 truncate">
              {formatMMK(totalValuation)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Search */}
      <div className="space-y-2.5 animate-fade-up delay-150">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl bg-[#111420] border border-[#262C42] self-start">
            {(
              [
                { id: "ACTIVE", label: `Active (${activeProducts.length})` },
                { id: "LOW", label: `Low Stock (${lowStockProducts.length})` },
                {
                  id: "ARCHIVED",
                  label: `Archived (${
                    products.filter((p) => p.isArchived).length
                  })`,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStockFilter(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  stockFilter === t.id
                    ? "bg-[#1D2338] text-white border border-[#343E60]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product or category..."
              className="pl-9 rounded-xl bg-[#171B2B] border-[#2C334D] text-slate-100"
            />
          </div>
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={`px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition-colors ${
                categoryFilter === "ALL"
                  ? "bg-rose-500/20 text-rose-200 border-rose-500/45"
                  : "bg-[#171B2B] text-slate-400 border-[#2C334D]"
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition-colors ${
                  categoryFilter === cat.id
                    ? "bg-rose-500/20 text-rose-200 border-rose-500/45"
                    : "bg-[#171B2B] text-slate-400 border-[#2C334D]"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Product Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 animate-fade-up delay-225">
        {filteredProducts.length === 0 ? (
          <Card className="md:col-span-2 bg-[#171B2B] border-[#2C334D] rounded-3xl">
            <CardContent className="p-8 text-center space-y-2">
              <Package className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="text-sm text-slate-400">
                No products match your current filter.
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredProducts.map((p) => {
            const isLow = !p.isArchived && p.currentStock <= p.minStock;
            const unitProfit = p.defaultSellPrice - p.defaultCostPrice;

            return (
              <Card
                key={p.id}
                className={`bg-[#171B2B] border rounded-3xl transition-all ${
                  isLow
                    ? "border-amber-500/45"
                    : "border-[#2C334D] hover:border-rose-500/45"
                }`}
              >
                <CardContent className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm sm:text-base text-white truncate">
                        {p.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {p.categoryName && (
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-[#0F121D] text-slate-300 border-[#2B324B]"
                          >
                            {p.categoryName}
                          </Badge>
                        )}
                        {isLow && (
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-amber-500/15 text-amber-300 border-amber-500/40"
                          >
                            Low Stock (Min {p.minStock})
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-base sm:text-lg font-bold ${
                          p.currentStock <= 0
                            ? "text-rose-400"
                            : isLow
                              ? "text-amber-300"
                              : "text-emerald-300"
                        }`}
                      >
                        {p.currentStock}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          {p.unit}
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        Val: {formatMMK(p.stockValue)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#252B42] text-xs">
                    <div>
                      <p className="text-[10px] text-slate-400">
                        Avg Cost (WAC)
                      </p>
                      <p className="font-mono font-semibold text-slate-200 mt-0.5">
                        {formatMMK(p.defaultCostPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Sell Price</p>
                      <p className="font-mono font-semibold text-white mt-0.5">
                        {formatMMK(p.defaultSellPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">Unit Margin</p>
                      <p
                        className={`font-mono font-semibold mt-0.5 ${
                          unitProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {unitProfit >= 0 ? "+" : ""}
                        {formatMMK(unitProfit)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#252B42]">
                    {!p.isArchived ? (
                      <button
                        type="button"
                        onClick={() => openStockIn(p.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <ArrowDownToLine className="w-3.5 h-3.5" />
                        <span>+ Stock In</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">Archived</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-[#232940]"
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
                        className="p-2 rounded-xl text-slate-300 hover:text-amber-300 hover:bg-[#232940]"
                        title={p.isArchived ? "Restore" : "Archive"}
                      >
                        {p.isArchived ? (
                          <RotateCcw className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (!confirm(`Delete "${p.name}"?`)) return;
                          startTransition(async () => {
                            const res = await deleteProductAction(p.id);
                            if (res?.error) toast.error(res.error);
                            else toast.success("Product deleted");
                          });
                        }}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                        title="Delete Product"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Recent Stock Movements History */}
      <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3.5">
        <h2 className="font-bold text-base text-white">
          Recent Stock Movements
        </h2>

        {movements.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No stock movements recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {movements.map((mv) => (
              <div
                key={`${mv.kind}-${mv.id}`}
                className="p-3 rounded-2xl bg-[#0F121D] border border-[#252B42] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-xs sm:text-sm text-white truncate">
                      {mv.productName}
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        mv.reason === "STOCK_IN"
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                          : mv.reason === "SALES_RETURN"
                            ? "bg-sky-500/15 text-sky-300 border-sky-500/35"
                            : "bg-amber-500/15 text-amber-300 border-amber-500/35"
                      }`}
                    >
                      {mv.reason}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {formatDateShort(mv.date)}
                    {mv.supplierName ? ` • ${mv.supplierName}` : ""}
                    {mv.unitCost !== null
                      ? ` • @ ${formatMMK(mv.unitCost)}`
                      : ""}
                    {mv.note ? ` • ${mv.note}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono text-xs sm:text-sm font-bold ${
                      mv.quantity >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {mv.quantity >= 0 ? `+${mv.quantity}` : mv.quantity}{" "}
                    {mv.unit}
                  </span>

                  {mv.reason !== "SALES_RETURN" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (!confirm("Void this stock movement record?"))
                          return;
                        startTransition(async () => {
                          const res =
                            mv.kind === "STOCK_IN"
                              ? await deleteStockInAction(mv.id)
                              : await deleteStockAdjustmentAction(mv.id);
                          if (res?.error) toast.error(res.error);
                          else toast.success("Stock movement voided");
                        });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                      title="Void Record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Product Drawer */}
      <BottomDrawer
        open={productDrawerOpen}
        onClose={() => setProductDrawerOpen(false)}
        title={editingProduct ? "Edit Product" : "Add New Product"}
        subtitle="Set product unit, cost price, selling price, and low-stock alert"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Product Name
            </label>
            <Input
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="e.g. NIVEA Body Lotion 400ml"
              className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={pCategoryId}
                onChange={(e) => setPCategoryId(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] text-sm text-slate-100"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Unit (ရေတွက်ပုံ)
              </label>
              <UnitDropdownInput value={pUnit} onChange={setPUnit} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Cost Price (ဝယ်ဈေး MMK)
              </label>
              <Input
                type="number"
                required
                min={0}
                value={pCost}
                onChange={(e) => setPCost(e.target.value)}
                placeholder="0"
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Sell Price (ရောင်းဈေး MMK)
              </label>
              <Input
                type="number"
                required
                min={0}
                value={pSell}
                onChange={(e) => setPSell(e.target.value)}
                placeholder="0"
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Low Stock Alert Min
              </label>
              <Input
                type="number"
                required
                min={0}
                value={pMinStock}
                onChange={(e) => setPMinStock(e.target.value)}
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
              />
            </div>

            {!editingProduct && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Opening Stock (လက်ကျန်အဖွင့်)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={pOpeningStock}
                  onChange={(e) => setPOpeningStock(e.target.value)}
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
                />
              </div>
            )}
          </div>

          {!editingProduct && Number(pOpeningStock) > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Opening Stock Date
              </label>
              <DatePicker value={pOpeningDate} onChange={setPOpeningDate} />
            </div>
          )}

          <SubmitButton
            loading={isPending}
            loadingText={
              editingProduct
                ? "ပြင်ဆင်သိမ်းဆည်းနေပါသည်..."
                : "ပစ္စည်းအသစ် သိမ်းနေပါသည်..."
            }
          >
            {editingProduct ? "Save Changes" : "Create Product"}
          </SubmitButton>
        </form>
      </BottomDrawer>

      {/* Stock-In Drawer with Weighted Average Cost (WAC) */}
      <BottomDrawer
        open={stockInOpen}
        onClose={() => setStockInOpen(false)}
        title="Record Stock-In (အဝယ်သွင်း)"
        subtitle="Automatically calculates Weighted Average Cost (WAC) on purchase"
      >
        {suppliers.length === 0 || activeProducts.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            Please add at least one Supplier and one Product before recording
            Stock-In.
          </p>
        ) : (
          <form onSubmit={handleSaveStockIn} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Purchase Date
                </label>
                <DatePicker value={siDate} onChange={setSiDate} />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Supplier
                </label>
                <EntityCombobox
                  options={supplierOptions}
                  value={siSupplierId}
                  onChange={setSiSupplierId}
                  placeholder="Choose supplier..."
                />
              </div>
            </div>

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
                  if (found) setSiUnitCost(String(found.defaultCostPrice));
                }}
                placeholder="Choose product..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Quantity ({selectedStockInProduct?.unit || "pcs"})
                </label>
                <Input
                  type="number"
                  required
                  min={1}
                  value={siQty}
                  onChange={(e) => setSiQty(e.target.value)}
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  New Unit Cost (MMK)
                </label>
                <Input
                  type="number"
                  required
                  min={0}
                  value={siUnitCost}
                  onChange={(e) => setSiUnitCost(e.target.value)}
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
                />
              </div>
            </div>

            {/* Costing Method Selector & Live WAC Calculator */}
            {selectedStockInProduct && parsedSiQty > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#0E111B] border border-[#2B324B] space-y-3 text-xs">
                <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                  <Calculator className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Unit Cost Update Rule (အရင်းဈေး တွက်ချက်ပုံ)</span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "WAC", label: "Weighted Avg (WAC)" },
                      { id: "LATEST", label: "Latest Price" },
                      { id: "KEEP", label: "Keep Old" },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setSiCostMode(mode.id)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-semibold border transition-all ${
                        siCostMode === mode.id
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/45"
                          : "bg-[#171B2B] text-slate-400 border-[#282F47] hover:text-slate-200"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#1D2234] space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-400">
                    <span>
                      Current Stock: {oldStockForWac}{" "}
                      {selectedStockInProduct.unit} @ {formatMMK(oldCostForWac)}
                    </span>
                    <span className="font-mono text-slate-300">
                      Bill: {formatMMK(parsedSiQty * parsedSiCost)}
                    </span>
                  </div>

                  <div className="flex justify-between font-bold text-xs pt-0.5">
                    <span className="text-slate-200">
                      Resulting Product Cost:
                    </span>
                    <span className="font-mono text-emerald-300">
                      {siCostMode === "WAC"
                        ? `${formatMMK(computedWacCost)} (WAC)`
                        : siCostMode === "LATEST"
                          ? `${formatMMK(parsedSiCost)} (Latest)`
                          : `${formatMMK(oldCostForWac)} (Unchanged)`}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Note (Optional)
              </label>
              <Input
                value={siNote}
                onChange={(e) => setSiNote(e.target.value)}
                placeholder="Supplier invoice / batch note..."
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
              />
            </div>

            <SubmitButton
              variant="emerald"
              loading={isPending}
              loadingText="အဝယ်စာရင်း သွင်းနေပါသည်..."
            >
              Save Stock-In
            </SubmitButton>
          </form>
        )}
      </BottomDrawer>

      {/* Stock Adjustment Drawer */}
      <BottomDrawer
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Stock Adjustment"
        subtitle="Record damaged, expired, internal shop use, or count correction"
      >
        {activeProducts.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            Add a product first before recording adjustments.
          </p>
        ) : (
          <form onSubmit={handleSaveAdjustment} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Product
              </label>
              <EntityCombobox
                options={productOptions}
                value={adjProductId}
                onChange={setAdjProductId}
                placeholder="Choose product..."
              />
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
                  Reason
                </label>
                <select
                  value={adjReason}
                  onChange={(e) =>
                    setAdjReason(
                      e.target.value as
                        | "DAMAGED"
                        | "EXPIRED"
                        | "INTERNAL_USE"
                        | "CORRECTION",
                    )
                  }
                  className="w-full h-10 px-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] text-sm text-slate-100"
                >
                  <option value="DAMAGED">Damaged (ပျက်စီး)</option>
                  <option value="EXPIRED">Expired (ရက်လွန်)</option>
                  <option value="INTERNAL_USE">Internal Use (ဆိုင်သုံး)</option>
                  <option value="CORRECTION">
                    Count Correction (စာရင်းညှိ)
                  </option>
                </select>
              </div>
            </div>

            {adjReason === "CORRECTION" && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjDirection("MINUS")}
                  className={`py-2 rounded-xl text-xs font-semibold border ${
                    adjDirection === "MINUS"
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                      : "bg-[#0E111B] text-slate-400 border-[#2B324B]"
                  }`}
                >
                  - Deduct Stock (လျှော့မည်)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjDirection("PLUS")}
                  className={`py-2 rounded-xl text-xs font-semibold border ${
                    adjDirection === "PLUS"
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/45"
                      : "bg-[#0E111B] text-slate-400 border-[#2B324B]"
                  }`}
                >
                  + Add Stock (တိုးမည်)
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Quantity
                </label>
                <Input
                  type="number"
                  required
                  min={1}
                  value={adjQty}
                  onChange={(e) => setAdjQty(e.target.value)}
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Note (Optional)
                </label>
                <Input
                  value={adjNote}
                  onChange={(e) => setAdjNote(e.target.value)}
                  placeholder="Remark..."
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
                />
              </div>
            </div>

            <SubmitButton
              variant="amber"
              loading={isPending}
              loadingText="စာရင်းညှိ သိမ်းနေပါသည်..."
            >
              Save Adjustment
            </SubmitButton>
          </form>
        )}
      </BottomDrawer>

      {/* Bulk Excel Import Drawer */}
      <BottomDrawer
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Products (.xlsx)"
        subtitle="Excel ဖိုင်ဖြင့် ကုန်ပစ္စည်းနှင့် လက်ကျန်အဖွင့်များကို တစ်ခါတည်း ထည့်သွင်းပါ"
      >
        <form onSubmit={handleBulkImportSubmit} className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-[#0E111B] border border-[#2B324B] flex items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              <p className="font-semibold text-white">
                ၁။ နမူနာ Excel Template ရယူပါ
              </p>
              <p className="text-slate-400 mt-0.5">
                Column ခေါင်းစဉ်များ မမှားစေရန် Template ကို အရင်ဒေါင်းပါ
              </p>
            </div>
            <button
              type="button"
              disabled={downloadingTpl}
              onClick={handleDownloadTemplate}
              className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloadingTpl ? "Downloading..." : "Template"}</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              ၂။ Opening Stock ရက်စွဲ ရွေးပါ
            </label>
            <DatePicker value={importDate} onChange={setImportDate} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              ၃။ ဖြည့်ပြီးသား Excel ဖိုင် (.xlsx) ရွေးပါ
            </label>
            <input
              type="file"
              required
              accept=".xlsx"
              onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-xs text-slate-200 file:mr-3 file:py-1 file:px-3 file:rounded-xl file:border-0 file:bg-rose-600 file:text-white file:font-semibold"
            />
          </div>

          <SubmitButton
            loading={isPending}
            disabled={!importFile}
            loadingText="Excel စာရင်းများ သွင်းနေပါသည်..."
          >
            <Upload className="w-4 h-4" />
            <span>Upload &amp; Import Products</span>
          </SubmitButton>
        </form>
      </BottomDrawer>
    </div>
  );
}