"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  toggleArchiveProductAction,
  deleteProductAction,
} from "@/actions/stock.actions";
import { useLanguage } from "@/lib/i18n";
import PaginationBar from "@/components/shared/PaginationBar";
import ViewModeToggle, {
  usePersistedViewMode,
} from "@/components/shared/ViewModeToggle";
import CameraBarcodeScanner from "@/components/pos/CameraBarcodeScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { formatMMK } from "@/lib/constants";
import ProductListView from "./ProductListView";
import StockMovementsSection from "./StockMovementsSection";
import ProductFormDrawer from "./ProductFormDrawer";
import StockInDrawer from "./StockInDrawer";
import StockAdjustDrawer from "./StockAdjustDrawer";
import BulkImportDrawer from "./BulkImportDrawer";
import {
  getDaysUntil,
  type ProductRow,
  type StockMovementRow,
  type CategoryOption,
  type SupplierOption,
} from "./types";
import {
  Plus,
  ArrowDownToLine,
  SlidersHorizontal,
  Search,
  AlertTriangle,
  FileSpreadsheet,
  Camera,
} from "lucide-react";

export type { ProductRow, StockMovementRow } from "./types";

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
  const { lang, t } = useLanguage();
  const isMy = lang === "my";

  const [viewMode, setViewMode] = usePersistedViewMode(
    "ledger_view_products",
    "table",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState<
    "ACTIVE" | "LOW" | "EXPIRING" | "ARCHIVED"
  >("ACTIVE");
  const [searchScannerOpen, setSearchScannerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [prevCategories, setPrevCategories] = useState(categories);
  const [categoryList, setCategoryList] =
    useState<CategoryOption[]>(categories);

  if (categories !== prevCategories) {
    setPrevCategories(categories);
    setCategoryList(categories);
  }

  // Drawers state
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [stockInOpen, setStockInOpen] = useState(false);
  const [stockInProductId, setStockInProductId] = useState<string | undefined>(
    undefined,
  );
  const [adjOpen, setAdjOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const activeProducts = products.filter((p) => !p.isArchived);
  const lowStockProducts = activeProducts.filter(
    (p) => p.currentStock <= p.minStock,
  );
  const expiringProducts = activeProducts.filter(
    (p) => p.expiryDate && getDaysUntil(todayISO, p.expiryDate) <= 30,
  );
  const totalValuation = activeProducts.reduce((s, p) => s + p.stockValue, 0);

  const filteredProducts = products.filter((p) => {
    if (stockFilter === "ARCHIVED") {
      if (!p.isArchived) return false;
    } else {
      if (p.isArchived) return false;
      if (stockFilter === "LOW" && p.currentStock > p.minStock) return false;
      if (
        stockFilter === "EXPIRING" &&
        (!p.expiryDate || getDaysUntil(todayISO, p.expiryDate) > 30)
      ) {
        return false;
      }
    }

    if (categoryFilter !== "ALL" && p.categoryId !== categoryFilter) {
      return false;
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.categoryName ?? "").toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  function handleSearchBarcode(rawCode: string) {
    const clean = rawCode.trim();
    if (!clean) return;
    setSearch(clean);
    setPage(1);
    setSearchScannerOpen(false);
    const matched = products.find(
      (p) =>
        p.barcode && p.barcode.trim().toLowerCase() === clean.toLowerCase(),
    );
    if (matched) {
      setStockFilter(matched.isArchived ? "ARCHIVED" : "ACTIVE");
      setCategoryFilter("ALL");
      toast.success(
        isMy
          ? `တွေ့ရှိပါသည်: ${matched.name} (${matched.currentStock} ${matched.unit})`
          : `Found: ${matched.name} (${matched.currentStock} ${matched.unit})`,
      );
    } else {
      toast.info(
        isMy
          ? `Barcode "${clean}" ဖြင့် ရှာဖွေထားပါသည်`
          : `Filtered by barcode "${clean}"`,
      );
    }
  }

  function handleArchiveToggle(p: ProductRow) {
    startTransition(async () => {
      const res = await toggleArchiveProductAction(p.id);
      if (res?.error) toast.error(res.error);
      else
        toast.success(
          isMy
            ? p.isArchived
              ? "ပြန်လည်ဖွင့်လှစ်ပြီးပါပြီ"
              : "ပိတ်သိမ်းပြီးပါပြီ"
            : p.isArchived
              ? "Product restored"
              : "Product archived",
        );
    });
  }

  function handleDeleteProduct(p: ProductRow) {
    const msg = isMy
      ? `"${p.name}" ကို ဖျက်ရန် သေချာပါသလား?`
      : `Delete "${p.name}"?`;
    if (!confirm(msg)) return;
    startTransition(async () => {
      const res = await deleteProductAction(p.id);
      if (res?.error) toast.error(res.error);
      else toast.success(isMy ? "ဖျက်ပြီးပါပြီ" : "Product deleted");
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Header & Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {t.productsTitle}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">{t.productsSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={() => {
              setStockInProductId(undefined);
              setStockInOpen(true);
            }}
            className="rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm"
          >
            <ArrowDownToLine className="w-4 h-4 mr-1.5" />
            {t.stockIn}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setAdjOpen(true)}
            className="rounded-2xl bg-[#171B2B] hover:bg-[#232940] text-slate-200 border-[#2C334D] text-xs sm:text-sm"
          >
            <SlidersHorizontal className="w-4 h-4 mr-1.5 text-amber-400" />
            {t.adjust}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setImportOpen(true)}
            className="rounded-2xl bg-[#171B2B] hover:bg-[#232940] text-sky-300 border-[#2C334D] text-xs sm:text-sm"
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5" />
            {t.importExcel}
          </Button>

          <Button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setProductDrawerOpen(true);
            }}
            className="rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            {t.addProduct}
          </Button>
        </div>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-3 gap-3 animate-fade-up delay-75">
        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs text-slate-400">
              {t.activeItems}
            </p>
            <p className="font-mono text-base sm:text-xl font-bold text-white mt-1">
              {activeProducts.length}
            </p>
          </CardContent>
        </Card>

        <button
          type="button"
          onClick={() => {
            setStockFilter(stockFilter === "LOW" ? "ACTIVE" : "LOW");
            setPage(1);
          }}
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
              <span>{t.lowStock}</span>
            </div>
            <p className="font-mono text-base sm:text-xl font-bold text-amber-300 mt-1">
              {lowStockProducts.length}
            </p>
          </div>
        </button>

        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs text-slate-400">
              {t.stockValueWac}
            </p>
            <p className="font-mono text-sm sm:text-xl font-bold text-emerald-300 mt-1 truncate">
              {formatMMK(totalValuation)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters, Search, Barcode Scan & View Mode Toggle */}
      <div className="space-y-2.5 animate-fade-up delay-150">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap p-1 rounded-2xl bg-[#111420] border border-[#262C42] self-start shrink-0">
            {(
              [
                {
                  id: "ACTIVE",
                  label: `${t.activeTab} (${activeProducts.length})`,
                },
                {
                  id: "LOW",
                  label: `${t.lowStockTab} (${lowStockProducts.length})`,
                },
                ...(expiringProducts.length > 0
                  ? [
                      {
                        id: "EXPIRING" as const,
                        label: `${t.expiringTab} (${expiringProducts.length})`,
                      },
                    ]
                  : []),
                {
                  id: "ARCHIVED",
                  label: `${t.archivedTab} (${
                    products.filter((p) => p.isArchived).length
                  })`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStockFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  stockFilter === tab.id
                    ? "bg-[#1D2338] text-white border border-[#343E60]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto lg:min-w-80 lg:max-w-md justify-end">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t.productSearchPlaceholder}
                className="pl-9 h-9 rounded-xl bg-[#171B2B] border-[#2C334D] text-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={() => setSearchScannerOpen(true)}
              className="h-9 px-3 rounded-xl bg-[#171B2B] hover:bg-[#232940] text-rose-300 border border-rose-500/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              title={
                isMy ? "Barcode ဖြင့် ရှာဖွေမည်" : "Scan Barcode to Search"
              }
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.scan}</span>
            </button>

            <ViewModeToggle
              mode={viewMode}
              onChange={setViewMode}
              isMy={isMy}
            />
          </div>
        </div>

        {categoryList.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                setCategoryFilter("ALL");
                setPage(1);
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold border shrink-0 transition-colors ${
                categoryFilter === "ALL"
                  ? "bg-rose-500/20 text-rose-200 border-rose-500/45"
                  : "bg-[#171B2B] text-slate-400 border-[#2C334D]"
              }`}
            >
              {t.allCategories}
            </button>
            {categoryList.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setPage(1);
                }}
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

      {/* Products List + Pagination */}
      <div className="space-y-3 animate-fade-up delay-225">
        <ProductListView
          products={paginatedProducts}
          viewMode={viewMode}
          todayISO={todayISO}
          isPending={isPending}
          onStockIn={(pid) => {
            setStockInProductId(pid);
            setStockInOpen(true);
          }}
          onEdit={(p) => {
            setEditingProduct(p);
            setProductDrawerOpen(true);
          }}
          onArchiveToggle={handleArchiveToggle}
          onDelete={handleDeleteProduct}
        />

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={filteredProducts.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isMy={isMy}
        />
      </div>

      {/* Recent Stock Movements Table + Pagination */}
      <StockMovementsSection movements={movements} />

      {/* Modular Drawers */}
      <ProductFormDrawer
        open={productDrawerOpen}
        onClose={() => setProductDrawerOpen(false)}
        editingProduct={editingProduct}
        categoryList={categoryList}
        onCategoryAdded={(added) =>
          setCategoryList((prev) =>
            [...prev, added].sort((a, b) => a.name.localeCompare(b.name)),
          )
        }
        todayISO={todayISO}
      />

      <StockInDrawer
        open={stockInOpen}
        onClose={() => setStockInOpen(false)}
        initialProductId={stockInProductId}
        activeProducts={activeProducts}
        suppliers={suppliers}
        todayISO={todayISO}
      />

      <StockAdjustDrawer
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        activeProducts={activeProducts}
        todayISO={todayISO}
      />

      <BulkImportDrawer
        open={importOpen}
        onClose={() => setImportOpen(false)}
        todayISO={todayISO}
      />

      <CameraBarcodeScanner
        open={searchScannerOpen}
        onDetected={handleSearchBarcode}
        onClose={() => setSearchScannerOpen(false)}
      />
    </div>
  );
}