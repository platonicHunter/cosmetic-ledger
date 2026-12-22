"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  pageSizeOptions?: number[];
  isMy: boolean;
};

export default function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  isMy,
}: Props) {
  if (totalItems === 0) return null;
  if (
    totalPages <= 1 &&
    (!onPageSizeChange || totalItems <= Math.min(...pageSizeOptions))
  ) {
    return null;
  }

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-[#171B2B] border border-[#2C334D] text-xs">
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
        <p className="text-slate-400 font-mono">
          {isMy
            ? `စုစုပေါင်း ${totalItems} ခုမှ ${start}–${end} ပြနေသည်`
            : `Showing ${start}–${end} of ${totalItems}`}
        </p>

        {onPageSizeChange && totalItems > Math.min(...pageSizeOptions) && (
          <div className="inline-flex items-center gap-1.5">
            <span className="text-slate-500">
              {isMy ? "တစ်မျက်နှာ:" : "Rows:"}
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="h-7 px-2 rounded-lg bg-[#0F121D] border border-[#2C334D] font-mono text-xs text-slate-200 focus:outline-none focus:border-rose-500"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="h-8 px-2.5 rounded-xl bg-[#0F121D] hover:bg-[#232940] disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-[#2C334D] inline-flex items-center gap-1 font-semibold transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{isMy ? "ရှေ့" : "Prev"}</span>
          </button>

          <span className="px-3 py-1 rounded-xl bg-[#0E111B] border border-[#262C42] font-mono font-bold text-slate-200">
            {page} / {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="h-8 px-2.5 rounded-xl bg-[#0F121D] hover:bg-[#232940] disabled:opacity-40 disabled:pointer-events-none text-slate-200 border border-[#2C334D] inline-flex items-center gap-1 font-semibold transition-colors"
          >
            <span>{isMy ? "နောက်" : "Next"}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}