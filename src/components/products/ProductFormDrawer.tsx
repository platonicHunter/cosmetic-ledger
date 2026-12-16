"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { toast } from "sonner";
import {
  createProductAction,
  updateProductAction,
  createShopCategoryAction,
} from "@/actions/stock.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import CameraBarcodeScanner from "@/components/pos/CameraBarcodeScanner";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Input } from "@/components/ui/input";
import type { CategoryOption, ProductRow } from "./types";
import { ChevronDown, Check, FolderPlus, Camera } from "lucide-react";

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

type Props = {
  open: boolean;
  onClose: () => void;
  editingProduct: ProductRow | null;
  categoryList: CategoryOption[];
  onCategoryAdded: (added: CategoryOption) => void;
  todayISO: string;
};

export default function ProductFormDrawer({
  open,
  onClose,
  editingProduct,
  categoryList,
  onCategoryAdded,
  todayISO,
}: Props) {
  const { lang, t } = useLanguage();
  const isMy = lang === "my";

  const [isPending, startTransition] = useTransition();
  const [scannerOpen, setScannerOpen] = useState(false);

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

  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  const [prevKey, setPrevKey] = useState("CLOSED");
  const currentKey = open ? (editingProduct?.id ?? "NEW") : "CLOSED";
  if (currentKey !== prevKey) {
    setPrevKey(currentKey);
    if (open) {
      if (editingProduct) {
        setPName(editingProduct.name);
        setPCategoryId(editingProduct.categoryId ?? "");
        setPBarcode(editingProduct.barcode ?? "");
        setPUnit(editingProduct.unit || "pcs");
        setPCost(String(editingProduct.defaultCostPrice));
        setPSell(String(editingProduct.defaultSellPrice));
        setPWholesale(
          editingProduct.wholesalePrice !== null
            ? String(editingProduct.wholesalePrice)
            : "",
        );
        setPWholesaleMinQty(
          editingProduct.wholesaleMinQty !== null
            ? String(editingProduct.wholesaleMinQty)
            : "",
        );
        setPExpiryDate(editingProduct.expiryDate ?? "");
        setPMinStock(String(editingProduct.minStock));
      } else {
        setPName("");
        setPCategoryId(categoryList[0]?.id ?? "");
        setPBarcode("");
        setPUnit("pcs");
        setPCost("");
        setPSell("");
        setPWholesale("");
        setPWholesaleMinQty("");
        setPExpiryDate("");
        setPMinStock("2");
        setPOpeningStock("0");
        setPOpeningDate(todayISO);
      }
      setNewCatOpen(false);
      setNewCatName("");
      setScannerOpen(false);
    }
  }

  async function handleQuickCreateCategory() {
    if (creatingCat || !newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const res = await createShopCategoryAction(newCatName);
      if ("error" in res && res.error) {
        toast.error(res.error);
      } else if ("category" in res && res.category) {
        onCategoryAdded(res.category);
        setPCategoryId(res.category.id);
        setNewCatName("");
        setNewCatOpen(false);
        toast.success(
          isMy
            ? `Category "${res.category.name}" ထည့်သွင်းပြီးပါပြီ`
            : `Category "${res.category.name}" added`,
        );
      }
    } finally {
      setCreatingCat(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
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
          onClose();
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
          onClose();
          toast.success(
            isMy ? "ပစ္စည်းအသစ် ထည့်သွင်းပြီးပါပြီ" : "Product added",
          );
        }
      }
    });
  }

  return (
    <>
      <BottomDrawer
        open={open}
        onClose={() => !isPending && onClose()}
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
        <form onSubmit={handleSubmit} className="space-y-4">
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
                onClick={() => setScannerOpen(true)}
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

      <CameraBarcodeScanner
        open={scannerOpen}
        onDetected={(code) => {
          const clean = code.trim();
          if (!clean) return;
          setPBarcode(clean);
          setScannerOpen(false);
          toast.success(
            isMy ? `Barcode ဖတ်ပြီးပါပြီ: ${clean}` : `Scanned: ${clean}`,
          );
        }}
        onClose={() => setScannerOpen(false)}
      />
    </>
  );
}
