"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";

type Props = {
  href?: string;
  label?: string;
  filename?: string;
};

export default function ExcelExportButton({
  href = "/api/export/excel",
  label = "Export Excel",
  filename = "cosmetics-ledger.xlsx",
}: Props) {
  const [downloading, setDownloading] = useState(false);

  async function handleExport() {
    try {
      setDownloading(true);
      const res = await fetch(href);
      if (!res.ok) throw new Error("Export failed");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert("Unable to export Excel file. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <button
      type="button"
      disabled={downloading}
      onClick={handleExport}
      className="px-4 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] disabled:opacity-50 text-emerald-300 border border-[#2C334D] hover:border-emerald-500/50 rounded-2xl shadow-sm inline-flex items-center gap-2 transition-all"
    >
      {downloading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Download className="w-4 h-4 text-emerald-400" />
      )}
      <span>{downloading ? "Exporting..." : label}</span>
    </button>
  );
}