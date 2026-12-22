"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  downloadProductImportTemplateAction,
  bulkImportProductsAction,
} from "@/actions/stock.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Download, Upload } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  todayISO: string;
};

export default function BulkImportDrawer({ open, onClose, todayISO }: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [importDate, setImportDate] = useState(todayISO);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [downloadingTpl, setDownloadingTpl] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [prevOpen, setPrevOpen] = useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setImportDate(todayISO);
      setImportFile(null);
    }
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!importFile || isPending) return;

    let base64 = "";
    try {
      const buf = await importFile.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      base64 = btoa(binary);
    } catch {
      toast.error(
        isMy
          ? "Excel ဖိုင်ကို ဖတ်ရှု၍မရပါ — ဖိုင်ပြန်စစ်ဆေးပါ"
          : "Could not read the selected Excel file",
      );
      return;
    }

    startTransition(async () => {
      try {
        const res = await bulkImportProductsAction({
          base64,
          openingDate: importDate,
        });
        if ("error" in res && res.error) {
          toast.error(res.error);
        } else if ("importedCount" in res) {
          const skipped = res.skippedCount ?? 0;
          onClose();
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
      } catch {
        toast.error(
          isMy
            ? "Excel Import တင်ရာတွင် အမှားဖြစ်ပွားပါသည်"
            : "Failed to import Excel file",
        );
      }
    });
  }

  return (
    <BottomDrawer
      open={open}
      onClose={() => !isPending && onClose()}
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
      <form onSubmit={handleSubmit} className="space-y-4">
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
            {isMy ? "၂။ Opening Stock ရက်စွဲ ရွေးပါ" : "2. Opening Stock Date"}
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
            isMy ? "Excel စာရင်းများ သွင်းနေပါသည်..." : "Importing products..."
          }
        >
          <Upload className="w-4 h-4" />
          <span>
            {isMy ? "Upload တင်ပြီး သွင်းမည်" : "Upload & Import Products"}
          </span>
        </SubmitButton>
      </form>
    </BottomDrawer>
  );
}