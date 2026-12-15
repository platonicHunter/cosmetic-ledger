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
  createShopCategoryAction,
} from "@/actions/stock.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import EntityCombobox from "@/components/shared/EntityCombobox";
import CameraBarcodeScanner from "@/components/pos/CameraBarcodeScanner";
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
  Barcode,
  CalendarClock,
  FolderPlus,
  Camera,
} from "lucide-react";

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

type CategoryOption = { id: string; name: string; isOwn?: boolean };
type SupplierOption = { id: string; name: string; phone: string | null };

const UNIT_PRESETS = [
  { value: "pcs", en: "pcs", my: "pcs (ခု)" },
  { value: "bottle", en: "bottle", my: "bottle (ပုလင်း)" },
  { value: "box", en: "box", my: "box (ဘူး / သေတ္တာ)" },
  { value: "pack", en: "pack", my: "pack (ထုပ်)" },
  { value: "tube", en: "tube", my: "tube (တောင့်)" },
  { value: "jar", en: "jar", my: "jar (ဘူးဝိုင်း)" },
  { value: "set", en: "set", my: "set (စုံ)" },
  { value: "bag", en: "bag", my: "bag (အိတ်)" },
  { value: "can", en: "can", my: "can (သံဘူး)" },
  { value: "strip", en: "strip", my: "strip (ကတ်)" },
  { value: "kg", en: "kg", my: "kg (ကီလို)" },
  { value: "ml", en: "ml", my: "ml (မီလီလီတာ)" },
];

function getDaysUntil(fromISO: string, toISO: string): number {
  const a = Date.parse(`${fromISO}T00:00:00Z`);
  const b = Date.parse(`${toISO}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

function UnitDropdownInput({
  value,
  onChange,
  isMy,
}: {
  value: string;
  onChange: (val: string) => void;
  isMy: boolean;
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
          u.my.toLowerCase().includes(value.trim().toLowerCase()),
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
                <span>{isMy ? item.my : item.en}</span>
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
  const { lang, t } = useLanguage();
  const isMy = lang === "my";

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState<
    "ACTIVE" | "LOW" | "EXPIRING" | "ARCHIVED"
  >("ACTIVE");
  const [isPending, startTransition] = useTransition();

  // Unified Camera Scanner Mode ("SEARCH" | "PRODUCT_FORM" | "STOCK_IN" | null)
  const [scannerMode, setScannerMode] = useState<
    "SEARCH" | "PRODUCT_FORM" | "STOCK_IN" | null
  >(null);

  // Shop Categories local list
  const [categoryList, setCategoryList] =
    useState<CategoryOption[]>(categories);
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  // Add / Edit Product Drawer
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [pName, setPName] = useState("");
  const [pCategoryId, setPCategoryId] = useState("");
  const [pBarcode, setPBarcode] = useState("");
  const [pUnit, setPUnit] = useState("pcs");
  const [pCost, setPCost] = useState("");
  const [pSell, setPSell] = useState("");
  const [pWholesale, setPWholesale] = useState("");
  const [pWholesaleMinQty, setPWholesaleMinQty] = useState("");
  const [pExpiryDate, setPExpiryDate] = useState("");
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

  function handleCameraDetected(rawCode: string) {
    const clean = rawCode.trim();
    if (!clean) return;

    if (scannerMode === "PRODUCT_FORM") {
      setPBarcode(clean);
      setScannerMode(null);
      toast.success(
        isMy ? `Barcode ဖတ်ပြီးပါပြီ: ${clean}` : `Scanned: ${clean}`,
      );
      return;
    }

    if (scannerMode === "SEARCH") {
      setSearch(clean);
      setScannerMode(null);
      const matched = products.find(
        (p) =>
          p.barcode && p.barcode.trim().toLowerCase() === clean.toLowerCase(),
      );
      if (matched) {
        if (matched.isArchived) setStockFilter("ARCHIVED");
        else setStockFilter("ACTIVE");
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
      return;
    }

    if (scannerMode === "STOCK_IN") {
      const matched = activeProducts.find(
        (p) =>
          p.barcode && p.barcode.trim().toLowerCase() === clean.toLowerCase(),
      );
      if (!matched) {
        toast.error(
          isMy
            ? `Barcode "${clean}" နှင့် ကိုက်ညီသော ပစ္စည်းမတွေ့ပါ`
            : `No active product matches barcode "${clean}"`,
        );
        return;
      }
      setSiProductId(matched.id);
      setSiUnitCost(String(matched.defaultCostPrice));
      setScannerMode(null);
      toast.success(
        isMy ? `ရွေးချယ်ပြီး: ${matched.name}` : `Selected: ${matched.name}`,
      );
    }
  }

  function openNewProduct() {
    setEditingProduct(null);
    setPName("");
    setPCategoryId(categoryList[0]?.id ?? "");
    setPBarcode("");
    setScannerMode(null);
    setPUnit("pcs");
    setPCost("");
    setPSell("");
    setPWholesale("");
    setPWholesaleMinQty("");
    setPExpiryDate("");
    setPMinStock("2");
    setPOpeningStock("0");
    setPOpeningDate(todayISO);
    setNewCatOpen(false);
    setNewCatName("");
    setProductDrawerOpen(true);
  }

  function openEditProduct(p: ProductRow) {
    setEditingProduct(p);
    setPName(p.name);
    setPCategoryId(p.categoryId ?? "");
    setPBarcode(p.barcode ?? "");
    setScannerMode(null);
    setPUnit(p.unit || "pcs");
    setPCost(String(p.defaultCostPrice));
    setPSell(String(p.defaultSellPrice));
    setPWholesale(p.wholesalePrice !== null ? String(p.wholesalePrice) : "");
    setPWholesaleMinQty(
      p.wholesaleMinQty !== null ? String(p.wholesaleMinQty) : "",
    );
    setPExpiryDate(p.expiryDate ?? "");
    setPMinStock(String(p.minStock));
    setNewCatOpen(false);
    setNewCatName("");
    setProductDrawerOpen(true);
  }

  async function handleQuickCreateCategory() {
    if (creatingCat || !newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const res = await createShopCategoryAction(newCatName);
      if ("error" in res && res.error) {
        toast.error(res.error);
      } else if ("category" in res && res.category) {
        const added = res.category;
        setCategoryList((prev) =>
          [...prev, added].sort((a, b) => a.name.localeCompare(b.name)),
        );
        setPCategoryId(added.id);
        setNewCatName("");
        setNewCatOpen(false);
        toast.success(
          isMy
            ? `Category "${added.name}" ထည့်သွင်းပြီးပါပြီ`
            : `Category "${added.name}" added`,
        );
      }
    } finally {
      setCreatingCat(false);
    }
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

    const parsedWholesale =
      pWholesale.trim() !== "" ? Number(pWholesale) : null;
    const parsedWholesaleMinQty =
      pWholesaleMinQty.trim() !== "" && Number(pWholesaleMinQty) > 0
        ? Number(pWholesaleMinQty)
        : null;

    startTransition(async () => {
      if (editingProduct) {
        const res = await updateProductAction(editingProduct.id, {
          name: pName,
          categoryId: pCategoryId || undefined,
          barcode: pBarcode || null,
          unit: pUnit,
          defaultCostPrice: Number(pCost || 0),
          defaultSellPrice: Number(pSell || 0),
          wholesalePrice: parsedWholesale,
          wholesaleMinQty: parsedWholesaleMinQty,
          expiryDate: pExpiryDate || null,
          minStock: Number(pMinStock || 0),
        });
        if (res?.error) toast.error(res.error);
        else {
          setProductDrawerOpen(false);
          toast.success(isMy ? "ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ" : "Product updated");
        }
      } else {
        const res = await createProductAction({
          name: pName,
          categoryId: pCategoryId || undefined,
          barcode: pBarcode || null,
          unit: pUnit,
          date: pOpeningDate,
          defaultCostPrice: Number(pCost || 0),
          defaultSellPrice: Number(pSell || 0),
          wholesalePrice: parsedWholesale,
          wholesaleMinQty: parsedWholesaleMinQty,
          expiryDate: pExpiryDate || null,
          minStock: Number(pMinStock || 0),
          openingStock: Number(pOpeningStock || 0),
        });
        if (res?.error) toast.error(res.error);
        else {
          setProductDrawerOpen(false);
          toast.success(
            isMy ? "ပစ္စည်းအသစ် ထည့်သွင်းပြီးပါပြီ" : "Product added",
          );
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
          isMy
            ? "အဝယ်စာရင်း သွင်းပြီးပါပြီ"
            : siCostMode === "WAC"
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
        toast.success(
          isMy ? "စာရင်းညှိ သိမ်းဆည်းပြီးပါပြီ" : "Stock adjustment saved",
        );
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
      toast.error(
        isMy ? "Template ဒေါင်းလုဒ်ဆွဲမရပါ" : "Failed to download template",
      );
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
          isMy
            ? `ပစ္စည်း ${res.importedCount} မျိုး ထည့်သွင်းပြီးပါပြီ${
                skipped > 0 ? ` (ရှိပြီးသား ${skipped} ခု ကျော်ခဲ့သည်)` : ""
              }`
            : `Imported ${res.importedCount} products${
                skipped > 0 ? ` (${skipped} duplicates skipped)` : ""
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
            {t.productsTitle}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">{t.productsSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={() => openStockIn()}
            className="rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm"
          >
            <ArrowDownToLine className="w-4 h-4 mr-1.5" />
            {t.stockIn}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => openAdjustment()}
            className="rounded-2xl bg-[#171B2B] hover:bg-[#232940] text-slate-200 border-[#2C334D] text-xs sm:text-sm"
          >
            <SlidersHorizontal className="w-4 h-4 mr-1.5 text-amber-400" />
            {t.adjust}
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
            {t.importExcel}
          </Button>

          <Button
            type="button"
            onClick={openNewProduct}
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

      {/* Filters & Search + Camera Barcode Scan */}
      <div className="space-y-2.5 animate-fade-up delay-150">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap p-1 rounded-2xl bg-[#111420] border border-[#262C42] self-start">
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
                onClick={() => setStockFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  stockFilter === tab.id
                    ? "bg-[#1D2338] text-white border border-[#343E60]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-1 sm:max-w-sm">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.productSearchPlaceholder}
                className="pl-9 rounded-xl bg-[#171B2B] border-[#2C334D] text-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={() => setScannerMode("SEARCH")}
              className="h-9 px-3 rounded-xl bg-[#171B2B] hover:bg-[#232940] text-rose-300 border border-rose-500/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              title={
                isMy ? "Barcode ဖြင့် ရှာဖွေမည်" : "Scan Barcode to Search"
              }
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{t.scan}</span>
            </button>
          </div>
        </div>

        {categoryList.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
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
              <p className="text-sm text-slate-400">{t.noMatchingFilter}</p>
            </CardContent>
          </Card>
        ) : (
          filteredProducts.map((p) => {
            const isLow = !p.isArchived && p.currentStock <= p.minStock;
            const unitProfit = p.defaultSellPrice - p.defaultCostPrice;
            const daysToExpiry = p.expiryDate
              ? getDaysUntil(todayISO, p.expiryDate)
              : null;
            const isExpired = daysToExpiry !== null && daysToExpiry < 0;
            const isExpiringSoon =
              daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= 30;

            return (
              <Card
                key={p.id}
                className={`bg-[#171B2B] border rounded-3xl transition-all ${
                  isExpired
                    ? "border-rose-500/55"
                    : isLow || isExpiringSoon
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
                        {p.barcode && (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono bg-[#0F121D] text-sky-300 border-sky-500/35 inline-flex items-center gap-1"
                          >
                            <Barcode className="w-3 h-3" />
                            {p.barcode}
                          </Badge>
                        )}
                        {isLow && (
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-amber-500/15 text-amber-300 border-amber-500/40"
                          >
                            {isMy
                              ? `လက်ကျန်နည်း (Min ${p.minStock})`
                              : `Low Stock (Min ${p.minStock})`}
                          </Badge>
                        )}
                        {p.expiryDate && (
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-mono inline-flex items-center gap-1 ${
                              isExpired
                                ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                                : isExpiringSoon
                                  ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                                  : "bg-[#0F121D] text-slate-400 border-[#2B324B]"
                            }`}
                          >
                            <CalendarClock className="w-3 h-3" />
                            {isExpired
                              ? `Expired: ${p.expiryDate}`
                              : `Exp: ${p.expiryDate}`}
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
                        {t.avgCostWac}
                      </p>
                      <p className="font-mono font-semibold text-slate-200 mt-0.5">
                        {formatMMK(p.defaultCostPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">
                        {t.retailWholesale}
                      </p>
                      <p className="font-mono font-semibold text-white mt-0.5">
                        {formatMMK(p.defaultSellPrice)}
                      </p>
                      {p.wholesalePrice !== null && (
                        <p className="font-mono text-[10px] text-sky-300">
                          WS: {formatMMK(p.wholesalePrice)}
                          {p.wholesaleMinQty ? ` (${p.wholesaleMinQty}+)` : ""}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">
                        {t.unitMargin}
                      </p>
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
                        <span>+ {t.stockIn}</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {t.archived}
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-[#232940]"
                        title="Edit"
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
                                isMy
                                  ? p.isArchived
                                    ? "ပြန်လည်ဖွင့်လှစ်ပြီးပါပြီ"
                                    : "ပိတ်သိမ်းပြီးပါပြီ"
                                  : p.isArchived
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
                          const msg = isMy
                            ? `"${p.name}" ကို ဖျက်ရန် သေချာပါသလား?`
                            : `Delete "${p.name}"?`;
                          if (!confirm(msg)) return;
                          startTransition(async () => {
                            const res = await deleteProductAction(p.id);
                            if (res?.error) toast.error(res.error);
                            else
                              toast.success(
                                isMy ? "ဖျက်ပြီးပါပြီ" : "Product deleted",
                              );
                          });
                        }}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                        title="Delete"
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
        <h2 className="font-bold text-base text-white">{t.recentMovements}</h2>

        {movements.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            {t.noMovements}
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
                        const msg = isMy
                          ? "ဤ Stock မှတ်တမ်းကို ပယ်ဖျက်ရန် သေချာပါသလား?"
                          : "Void this stock movement record?";
                        if (!confirm(msg)) return;
                        startTransition(async () => {
                          const res =
                            mv.kind === "STOCK_IN"
                              ? await deleteStockInAction(mv.id)
                              : await deleteStockAdjustmentAction(mv.id);
                          if (res?.error) toast.error(res.error);
                          else
                            toast.success(
                              isMy
                                ? "မှတ်တမ်း ပယ်ဖျက်ပြီးပါပြီ"
                                : "Stock movement voided",
                            );
                        });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                      title="Void"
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
        title={
          editingProduct
            ? isMy
              ? "ကုန်ပစ္စည်း ပြင်ဆင်ရန်"
              : "Edit Product"
            : isMy
              ? "ကုန်ပစ္စည်းအသစ် ထည့်ရန်"
              : "Add New Product"
        }
        subtitle={
          isMy
            ? "အမျိုးအစား၊ Barcode၊ လက်လီ/လက်ကားဈေးနှင့် သက်တမ်းကုန်ရက် သတ်မှတ်ပါ"
            : "Set category, barcode, unit, retail/wholesale price & expiry date"
        }
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ပစ္စည်းအမည်" : "Product Name"}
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
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  {isMy ? "အမျိုးအစား" : "Category"}
                </label>
                <button
                  type="button"
                  onClick={() => setNewCatOpen((v) => !v)}
                  className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
                >
                  <FolderPlus className="w-3 h-3" />
                  <span>
                    {newCatOpen
                      ? isMy
                        ? "ပိတ်မည်"
                        : "Close"
                      : isMy
                        ? "+ အသစ်"
                        : "+ New"}
                  </span>
                </button>
              </div>
              <select
                value={pCategoryId}
                onChange={(e) => setPCategoryId(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] text-sm text-slate-100"
              >
                <option value="">
                  {isMy ? "အမျိုးအစား မရွေးပါ" : "Uncategorized"}
                </option>
                {categoryList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ရေတွက်ပုံ (Unit)" : "Unit"}
              </label>
              <UnitDropdownInput
                value={pUnit}
                onChange={setPUnit}
                isMy={isMy}
              />
            </div>
          </div>

          {newCatOpen && (
            <div className="p-3 rounded-2xl bg-[#0E111B] border border-rose-500/35 flex items-center gap-2">
              <Input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder={
                  isMy
                    ? "ဆိုင်အတွက် Category အမည်အသစ်..."
                    : "New shop category name..."
                }
                className="h-9 rounded-xl bg-[#171B2B] border-[#2B324B] text-xs text-slate-100"
              />
              <button
                type="button"
                disabled={creatingCat || !newCatName.trim()}
                onClick={handleQuickCreateCategory}
                className="px-3.5 h-9 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
              >
                {creatingCat ? "..." : isMy ? "ထည့်မည်" : "Add"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ဝယ်ဈေး (MMK)" : "Cost Price (MMK)"}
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
                {isMy ? "လက်လီရောင်းဈေး (MMK)" : "Retail Price (MMK)"}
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

          {/* Wholesale Price & Auto-Wholesale Min Qty */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "လက်ကားဈေး (MMK)" : "Wholesale Price"}
              </label>
              <Input
                type="number"
                min={0}
                value={pWholesale}
                onChange={(e) => setPWholesale(e.target.value)}
                placeholder={isMy ? "ထည့်လိုကထည့်ပါ" : "Optional"}
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "လက်ကား အနည်းဆုံးအရေအတွက်" : "Min Wholesale Qty"}
              </label>
              <Input
                type="number"
                min={1}
                value={pWholesaleMinQty}
                onChange={(e) => setPWholesaleMinQty(e.target.value)}
                placeholder={isMy ? "ဥပမာ - 5" : "e.g. 5"}
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Barcode / SKU
            </label>
            <div className="flex items-center gap-1.5">
              <Input
                type="text"
                value={pBarcode}
                onChange={(e) => setPBarcode(e.target.value)}
                placeholder={isMy ? "Barcode ရိုက်ထည့်ပါ" : "Scan or type code"}
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
              />
              <button
                type="button"
                onClick={() => setScannerMode("PRODUCT_FORM")}
                className="h-10 px-3 rounded-2xl bg-[#0E111B] hover:bg-[#232940] text-rose-300 border border-rose-500/40 text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                title={isMy ? "ကင်မရာဖြင့် Scan ဖတ်မည်" : "Scan Barcode"}
              >
                <Camera className="w-4 h-4" />
                <span>{t.scan}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "သက်တမ်းကုန်ရက်" : "Expiry Date"}
              </label>
              <input
                type="date"
                value={pExpiryDate}
                onChange={(e) => setPExpiryDate(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] font-mono text-xs sm:text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "လက်ကျန်နည်း သတိပေးအမှတ်" : "Low Stock Alert Min"}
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
          </div>

          {!editingProduct && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "လက်ကျန်အဖွင့်" : "Opening Stock"}
                </label>
                <Input
                  type="number"
                  min={0}
                  value={pOpeningStock}
                  onChange={(e) => setPOpeningStock(e.target.value)}
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
                />
              </div>

              {Number(pOpeningStock) > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {isMy ? "လက်ကျန်အဖွင့် ရက်စွဲ" : "Opening Stock Date"}
                  </label>
                  <DatePicker value={pOpeningDate} onChange={setPOpeningDate} />
                </div>
              )}
            </div>
          )}

          <SubmitButton
            loading={isPending}
            loadingText={
              isMy
                ? editingProduct
                  ? "ပြင်ဆင်သိမ်းဆည်းနေပါသည်..."
                  : "ပစ္စည်းအသစ် သိမ်းနေပါသည်..."
                : editingProduct
                  ? "Saving changes..."
                  : "Creating product..."
            }
          >
            {editingProduct
              ? isMy
                ? "ပြင်ဆင်မှု သိမ်းမည်"
                : "Save Changes"
              : isMy
                ? "ပစ္စည်းအသစ် သိမ်းမည်"
                : "Create Product"}
          </SubmitButton>
        </form>
      </BottomDrawer>

      {/* Stock-In Drawer with Weighted Average Cost (WAC) + Barcode Scan */}
      <BottomDrawer
        open={stockInOpen}
        onClose={() => setStockInOpen(false)}
        title={isMy ? "အဝယ်သွင်းရန် (Stock-In)" : "Record Stock-In"}
        subtitle={
          isMy
            ? "ပစ္စည်းအဝယ်သွင်းပြီး ပျမ်းမျှအရင်းဈေး (WAC) အလိုအလျောက် တွက်ချက်ပေးပါမည်"
            : "Automatically calculates Weighted Average Cost (WAC) on purchase"
        }
      >
        {suppliers.length === 0 || activeProducts.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            {isMy
              ? "အဝယ်မသွင်းမီ Supplier နှင့် Product အနည်းဆုံး ၁ ခုစီ အရင်ထည့်ပါ။"
              : "Please add at least one Supplier and one Product before recording Stock-In."}
          </p>
        ) : (
          <form onSubmit={handleSaveStockIn} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "အဝယ်ရက်စွဲ" : "Purchase Date"}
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
                  placeholder={
                    isMy ? "Supplier ရွေးပါ..." : "Choose supplier..."
                  }
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  {isMy ? "ကုန်ပစ္စည်း" : "Product"}
                </label>
                <button
                  type="button"
                  onClick={() => setScannerMode("STOCK_IN")}
                  className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
                >
                  <Camera className="w-3 h-3" />
                  <span>
                    {isMy ? "Barcode စကန်ဖတ်ရွေးမည်" : "Scan Barcode"}
                  </span>
                </button>
              </div>
              <EntityCombobox
                options={productOptions}
                value={siProductId}
                onChange={(id) => {
                  setSiProductId(id);
                  const found = activeProducts.find((p) => p.id === id);
                  if (found) setSiUnitCost(String(found.defaultCostPrice));
                }}
                placeholder={isMy ? "ပစ္စည်းရွေးပါ..." : "Choose product..."}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "အရေအတွက်" : "Quantity"} (
                  {selectedStockInProduct?.unit || "pcs"})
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
                  {isMy ? "ဝယ်ဈေးတစ်ခုချင်း (MMK)" : "New Unit Cost (MMK)"}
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

            {selectedStockInProduct && parsedSiQty > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#0E111B] border border-[#2B324B] space-y-3 text-xs">
                <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                  <Calculator className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {isMy ? "အရင်းဈေး တွက်ချက်ပုံ" : "Unit Cost Update Rule"}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: "WAC",
                        label: isMy ? "ပျမ်းမျှ (WAC)" : "Weighted Avg",
                      },
                      {
                        id: "LATEST",
                        label: isMy ? "နောက်ဆုံးဈေး" : "Latest Price",
                      },
                      {
                        id: "KEEP",
                        label: isMy ? "ဈေးဟောင်းထား" : "Keep Old",
                      },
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
                      {isMy ? "လက်ကျန်" : "Stock"}: {oldStockForWac}{" "}
                      {selectedStockInProduct.unit} @ {formatMMK(oldCostForWac)}
                    </span>
                    <span className="font-mono text-slate-300">
                      Bill: {formatMMK(parsedSiQty * parsedSiCost)}
                    </span>
                  </div>

                  <div className="flex justify-between font-bold text-xs pt-0.5">
                    <span className="text-slate-200">
                      {isMy ? "အရင်းဈေးအသစ်:" : "Resulting Cost:"}
                    </span>
                    <span className="font-mono text-emerald-300">
                      {siCostMode === "WAC"
                        ? `${formatMMK(computedWacCost)} (WAC)`
                        : siCostMode === "LATEST"
                          ? `${formatMMK(parsedSiCost)} (Latest)`
                          : `${formatMMK(oldCostForWac)}`}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "မှတ်ချက် (ထည့်လိုကထည့်ပါ)" : "Note (Optional)"}
              </label>
              <Input
                value={siNote}
                onChange={(e) => setSiNote(e.target.value)}
                placeholder={
                  isMy
                    ? "ဘောင်ချာနံပါတ် / မှတ်ချက်..."
                    : "Invoice / batch note..."
                }
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
              />
            </div>

            <SubmitButton
              variant="emerald"
              loading={isPending}
              loadingText={
                isMy ? "အဝယ်စာရင်း သွင်းနေပါသည်..." : "Saving Stock-In..."
              }
            >
              {isMy ? "အဝယ်စာရင်း သိမ်းမည်" : "Save Stock-In"}
            </SubmitButton>
          </form>
        )}
      </BottomDrawer>

      {/* Stock Adjustment Drawer */}
      <BottomDrawer
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title={isMy ? "Stock စာရင်းညှိရန်" : "Stock Adjustment"}
        subtitle={
          isMy
            ? "ပျက်စီး၊ ရက်လွန်၊ ဆိုင်သုံး နှင့် စာရင်းကိုက်ညှိခြင်းများ မှတ်တမ်းတင်ပါ"
            : "Record damaged, expired, internal shop use, or count correction"
        }
      >
        {activeProducts.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">
            {isMy
              ? "စာရင်းမညှိမီ ကုန်ပစ္စည်း အရင်ထည့်ပါ။"
              : "Add a product first before recording adjustments."}
          </p>
        ) : (
          <form onSubmit={handleSaveAdjustment} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ကုန်ပစ္စည်း" : "Product"}
              </label>
              <EntityCombobox
                options={productOptions}
                value={adjProductId}
                onChange={setAdjProductId}
                placeholder={isMy ? "ပစ္စည်းရွေးပါ..." : "Choose product..."}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "ရက်စွဲ" : "Date"}
                </label>
                <DatePicker value={adjDate} onChange={setAdjDate} />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "အကြောင်းအရင်း" : "Reason"}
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
                  <option value="DAMAGED">
                    {isMy ? "ပျက်စီး (Damaged)" : "Damaged"}
                  </option>
                  <option value="EXPIRED">
                    {isMy ? "ရက်လွန် (Expired)" : "Expired"}
                  </option>
                  <option value="INTERNAL_USE">
                    {isMy ? "ဆိုင်သုံး (Internal Use)" : "Internal Use"}
                  </option>
                  <option value="CORRECTION">
                    {isMy ? "စာရင်းညှိ (Correction)" : "Count Correction"}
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
                  {isMy ? "- လျှော့မည်" : "- Deduct Stock"}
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
                  {isMy ? "+ တိုးမည်" : "+ Add Stock"}
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {isMy ? "အရေအတွက်" : "Quantity"}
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
                  {isMy ? "မှတ်ချက်" : "Note (Optional)"}
                </label>
                <Input
                  value={adjNote}
                  onChange={(e) => setAdjNote(e.target.value)}
                  placeholder={isMy ? "မှတ်ချက်..." : "Remark..."}
                  className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
                />
              </div>
            </div>

            <SubmitButton
              variant="amber"
              loading={isPending}
              loadingText={
                isMy ? "စာရင်းညှိ သိမ်းနေပါသည်..." : "Saving adjustment..."
              }
            >
              {isMy ? "စာရင်းညှိ သိမ်းမည်" : "Save Adjustment"}
            </SubmitButton>
          </form>
        )}
      </BottomDrawer>

      {/* Bulk Excel Import Drawer */}
      <BottomDrawer
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={
          isMy
            ? "Excel ဖြင့် ပစ္စည်းအစုလိုက် သွင်းရန် (.xlsx)"
            : "Bulk Import Products (.xlsx)"
        }
        subtitle={
          isMy
            ? "Excel ဖိုင်ဖြင့် ကုန်ပစ္စည်းနှင့် လက်ကျန်အဖွင့်များကို တစ်ခါတည်း ထည့်သွင်းပါ"
            : "Upload an Excel spreadsheet to create products and opening stock at once"
        }
      >
        <form onSubmit={handleBulkImportSubmit} className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-[#0E111B] border border-[#2B324B] flex items-center justify-between gap-3">
            <div className="text-xs text-slate-300">
              <p className="font-semibold text-white">
                {isMy
                  ? "၁။ နမူနာ Excel Template ရယူပါ"
                  : "1. Download Sample Template"}
              </p>
              <p className="text-slate-400 mt-0.5">
                {isMy
                  ? "Barcode၊ လက်ကားဈေး၊ Min Wholesale Qty၊ Expiry Date များပါ တစ်ခါတည်း ဖြည့်နိုင်ပါသည်"
                  : "Includes Barcode, Wholesale Price, Min Wholesale Qty, and Expiry Date columns"}
              </p>
            </div>
            <button
              type="button"
              disabled={downloadingTpl}
              onClick={handleDownloadTemplate}
              className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloadingTpl ? "..." : "Template"}</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy
                ? "၂။ Opening Stock ရက်စွဲ ရွေးပါ"
                : "2. Opening Stock Date"}
            </label>
            <DatePicker value={importDate} onChange={setImportDate} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy
                ? "၃။ ဖြည့်ပြီးသား Excel ဖိုင် (.xlsx) ရွေးပါ"
                : "3. Select Filled Excel File (.xlsx)"}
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
            loadingText={
              isMy
                ? "Excel စာရင်းများ သွင်းနေပါသည်..."
                : "Importing products..."
            }
          >
            <Upload className="w-4 h-4" />
            <span>
              {isMy ? "Upload တင်ပြီး သွင်းမည်" : "Upload & Import Products"}
            </span>
          </SubmitButton>
        </form>
      </BottomDrawer>

      {/* Shared Camera Barcode Scanner Modal */}
      <CameraBarcodeScanner
        open={scannerMode !== null}
        onDetected={handleCameraDetected}
        onClose={() => setScannerMode(null)}
      />
    </div>
  );
}
