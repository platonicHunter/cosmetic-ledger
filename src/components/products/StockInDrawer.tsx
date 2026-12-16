"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createStockInAction } from "@/actions/stock.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import EntityCombobox from "@/components/shared/EntityCombobox";
import CameraBarcodeScanner from "@/components/pos/CameraBarcodeScanner";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Input } from "@/components/ui/input";
import { formatMMK } from "@/lib/constants";
import type { ProductRow, SupplierOption } from "./types";
import { Calculator, Camera } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  initialProductId?: string;
  activeProducts: ProductRow[];
  suppliers: SupplierOption[];
  todayISO: string;
};

export default function StockInDrawer({
  open,
  onClose,
  initialProductId,
  activeProducts,
  suppliers,
  todayISO,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [isPending, startTransition] = useTransition();
  const [scannerOpen, setScannerOpen] = useState(false);

  const [siSupplierId, setSiSupplierId] = useState("");
  const [siProductId, setSiProductId] = useState("");
  const [siDate, setSiDate] = useState(todayISO);
  const [siQty, setSiQty] = useState("1");
  const [siUnitCost, setSiUnitCost] = useState("");
  const [siCostMode, setSiCostMode] = useState<"WAC" | "LATEST" | "KEEP">(
    "WAC",
  );
  const [siNote, setSiNote] = useState("");

  const [prevKey, setPrevKey] = useState("CLOSED");
  const currentKey = open ? (initialProductId ?? "DEFAULT") : "CLOSED";
  if (currentKey !== prevKey) {
    setPrevKey(currentKey);
    if (open) {
      const target =
        activeProducts.find((p) => p.id === initialProductId) ??
        activeProducts[0];
      setSiSupplierId(suppliers[0]?.id ?? "");
      setSiProductId(target?.id ?? "");
      setSiDate(todayISO);
      setSiQty("1");
      setSiUnitCost(target ? String(target.defaultCostPrice) : "");
      setSiCostMode("WAC");
      setSiNote("");
      setScannerOpen(false);
    }
  }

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

  const selectedProduct = activeProducts.find((p) => p.id === siProductId);
  const parsedQty = Math.max(0, Number(siQty) || 0);
  const parsedCost = Math.max(0, Number(siUnitCost) || 0);
  const oldStock = Math.max(0, selectedProduct?.currentStock ?? 0);
  const oldCost = selectedProduct?.defaultCostPrice ?? 0;
  const computedWac =
    oldStock + parsedQty > 0
      ? Math.round(
          (oldStock * oldCost + parsedQty * parsedCost) /
            (oldStock + parsedQty),
        )
      : parsedCost;

  function handleSubmit(e: React.FormEvent) {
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
        onClose();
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

  return (
    <>
      <BottomDrawer
        open={open}
        onClose={() => !isPending && onClose()}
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
          <form onSubmit={handleSubmit} className="space-y-4">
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
                  onClick={() => setScannerOpen(true)}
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
                  {selectedProduct?.unit || "pcs"})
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

            {selectedProduct && parsedQty > 0 && (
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
                      {isMy ? "လက်ကျန်" : "Stock"}: {oldStock}{" "}
                      {selectedProduct.unit} @ {formatMMK(oldCost)}
                    </span>
                    <span className="font-mono text-slate-300">
                      Bill: {formatMMK(parsedQty * parsedCost)}
                    </span>
                  </div>

                  <div className="flex justify-between font-bold text-xs pt-0.5">
                    <span className="text-slate-200">
                      {isMy ? "အရင်းဈေးအသစ်:" : "Resulting Cost:"}
                    </span>
                    <span className="font-mono text-emerald-300">
                      {siCostMode === "WAC"
                        ? `${formatMMK(computedWac)} (WAC)`
                        : siCostMode === "LATEST"
                          ? `${formatMMK(parsedCost)} (Latest)`
                          : `${formatMMK(oldCost)}`}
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

      <CameraBarcodeScanner
        open={scannerOpen}
        onDetected={(rawCode) => {
          const clean = rawCode.trim();
          const matched = activeProducts.find(
            (p) =>
              p.barcode &&
              p.barcode.trim().toLowerCase() === clean.toLowerCase(),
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
          setScannerOpen(false);
          toast.success(
            isMy
              ? `ရွေးချယ်ပြီး: ${matched.name}`
              : `Selected: ${matched.name}`,
          );
        }}
        onClose={() => setScannerOpen(false)}
      />
    </>
  );
}
