"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { ViewMode } from "@/components/shared/ViewModeToggle";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMMK } from "@/lib/constants";
import { getDaysUntil, type ProductRow } from "./types";
import {
  Package,
  ArrowDownToLine,
  Pencil,
  Archive,
  RotateCcw,
  Trash2,
  Barcode,
  CalendarClock,
} from "lucide-react";

type Props = {
  products: ProductRow[];
  viewMode: ViewMode;
  todayISO: string;
  isPending: boolean;
  onStockIn: (productId: string) => void;
  onEdit: (product: ProductRow) => void;
  onArchiveToggle: (product: ProductRow) => void;
  onDelete: (product: ProductRow) => void;
};

export default function ProductListView({
  products,
  viewMode,
  todayISO,
  isPending,
  onStockIn,
  onEdit,
  onArchiveToggle,
  onDelete,
}: Props) {
  const { lang, t } = useLanguage();
  const isMy = lang === "my";
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);

  if (products.length === 0) {
    return (
      <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
        <CardContent className="p-8 text-center space-y-2">
          <Package className="w-8 h-8 text-rose-400 mx-auto" />
          <p className="text-sm text-slate-400">{t.noMatchingFilter}</p>
        </CardContent>
      </Card>
    );
  }

  if (viewMode === "card") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {products.map((p) => {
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
                    <p className="text-[10px] text-slate-400">{t.avgCostWac}</p>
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
                    <p className="text-[10px] text-slate-400">{t.unitMargin}</p>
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
                      onClick={() => onStockIn(p.id)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <ArrowDownToLine className="w-3.5 h-3.5" />
                      <span>+ {t.stockIn}</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">{t.archived}</span>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(p)}
                      className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-[#232940]"
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onArchiveToggle(p)}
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
                      onClick={() => onDelete(p)}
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
        })}
      </div>
    );
  }

  return (
    <>
      {/* DESKTOP FULL TABLE */}
      <Card className="hidden md:block bg-[#171B2B] border-[#2C334D] rounded-3xl overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow className="border-[#262C42] hover:bg-transparent">
              <TableHead className="text-slate-400 pl-4">
                {isMy ? "ပစ္စည်းအမည်" : "Product"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "လက်ကျန်" : "Stock"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {t.avgCostWac}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {t.retailWholesale}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {t.unitMargin}
              </TableHead>
              <TableHead className="text-right text-slate-400 pr-4">
                {isMy ? "လုပ်ဆောင်ချက်" : "Actions"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => {
              const isLow = !p.isArchived && p.currentStock <= p.minStock;
              const unitProfit = p.defaultSellPrice - p.defaultCostPrice;
              const daysToExpiry = p.expiryDate
                ? getDaysUntil(todayISO, p.expiryDate)
                : null;
              const isExpired = daysToExpiry !== null && daysToExpiry < 0;
              const isExpiringSoon =
                daysToExpiry !== null &&
                daysToExpiry >= 0 &&
                daysToExpiry <= 30;

              return (
                <TableRow
                  key={p.id}
                  className="border-[#262C42] hover:bg-[#1C2134]"
                >
                  <TableCell className="pl-4 py-3 whitespace-normal max-w-xs">
                    <p className="font-bold text-sm text-white leading-snug">
                      {p.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-1 mt-1">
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
                          <Barcode className="w-2.5 h-2.5" />
                          {p.barcode}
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
                          <CalendarClock className="w-2.5 h-2.5" />
                          {p.expiryDate}
                        </Badge>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="text-right py-3">
                    <p
                      className={`font-mono text-sm font-bold ${
                        p.currentStock <= 0
                          ? "text-rose-400"
                          : isLow
                            ? "text-amber-300"
                            : "text-emerald-300"
                      }`}
                    >
                      {p.currentStock}{" "}
                      <span className="text-[11px] font-normal text-slate-400">
                        {p.unit}
                      </span>
                    </p>
                    <p className="font-mono text-[10px] text-slate-500">
                      {formatMMK(p.stockValue)}
                    </p>
                  </TableCell>

                  <TableCell className="text-right font-mono text-xs text-slate-200 py-3">
                    {formatMMK(p.defaultCostPrice)}
                  </TableCell>

                  <TableCell className="text-right py-3">
                    <p className="font-mono text-xs font-bold text-white">
                      {formatMMK(p.defaultSellPrice)}
                    </p>
                    {p.wholesalePrice !== null && (
                      <p className="font-mono text-[10px] text-sky-300">
                        WS: {formatMMK(p.wholesalePrice)}
                        {p.wholesaleMinQty ? ` (${p.wholesaleMinQty}+)` : ""}
                      </p>
                    )}
                  </TableCell>

                  <TableCell className="text-right py-3">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        unitProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {unitProfit >= 0 ? "+" : ""}
                      {formatMMK(unitProfit)}
                    </span>
                  </TableCell>

                  <TableCell className="text-right pr-4 py-3">
                    <div className="inline-flex items-center gap-1">
                      {!p.isArchived && (
                        <button
                          type="button"
                          onClick={() => onStockIn(p.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          title={t.stockIn}
                        >
                          <ArrowDownToLine className="w-3 h-3" />
                          <span>+</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(p)}
                        className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-[#232940]"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => onArchiveToggle(p)}
                        className="p-1.5 rounded-xl text-slate-300 hover:text-amber-300 hover:bg-[#232940]"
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
                        onClick={() => onDelete(p)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {/* MOBILE COMPACT 3-COLUMN EXPANDABLE TABLE */}
      <div className="md:hidden bg-[#171B2B] border border-[#2C334D] rounded-3xl overflow-hidden divide-y divide-[#252B42]">
        <div className="grid grid-cols-12 gap-2 px-3.5 py-2.5 bg-[#111420] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="col-span-6">{isMy ? "ပစ္စည်းအမည်" : "Product"}</span>
          <span className="col-span-3 text-right">
            {isMy ? "လက်ကျန်" : "Stock"}
          </span>
          <span className="col-span-3 text-right">
            {isMy ? "ဈေးနှုန်း" : "Price"}
          </span>
        </div>

        {products.map((p) => {
          const isLow = !p.isArchived && p.currentStock <= p.minStock;
          const unitProfit = p.defaultSellPrice - p.defaultCostPrice;
          const isExpanded = expandedMobileId === p.id;
          const daysToExpiry = p.expiryDate
            ? getDaysUntil(todayISO, p.expiryDate)
            : null;
          const isExpired = daysToExpiry !== null && daysToExpiry < 0;

          return (
            <div key={p.id}>
              <button
                type="button"
                onClick={() => setExpandedMobileId(isExpanded ? null : p.id)}
                className={`w-full grid grid-cols-12 gap-2 items-center px-3.5 py-3 text-left transition-colors ${
                  isExpanded ? "bg-[#1C2236]" : "active:bg-[#1C2134]"
                }`}
              >
                <div className="col-span-6 min-w-0">
                  <p className="font-semibold text-xs text-white truncate">
                    {p.name}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400 truncate">
                    {p.categoryName && (
                      <span className="truncate">{p.categoryName}</span>
                    )}
                    {isLow && (
                      <span className="text-amber-300 font-semibold shrink-0">
                        • Low
                      </span>
                    )}
                    {isExpired && (
                      <span className="text-rose-400 font-semibold shrink-0">
                        • Exp
                      </span>
                    )}
                  </div>
                </div>

                <div className="col-span-3 text-right">
                  <span
                    className={`font-mono text-xs font-bold ${
                      p.currentStock <= 0
                        ? "text-rose-400"
                        : isLow
                          ? "text-amber-300"
                          : "text-emerald-300"
                    }`}
                  >
                    {p.currentStock}
                  </span>
                  <span className="text-[10px] text-slate-400 ml-0.5">
                    {p.unit}
                  </span>
                </div>

                <div className="col-span-3 text-right min-w-0">
                  <p className="font-mono text-xs font-bold text-white truncate">
                    {formatMMK(p.defaultSellPrice)}
                  </p>
                  {p.wholesalePrice !== null && (
                    <p className="font-mono text-[9px] text-sky-300 truncate">
                      WS {formatMMK(p.wholesalePrice)}
                    </p>
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="px-3.5 pb-3.5 pt-2 bg-[#121624] border-t border-[#252B42] space-y-2.5 text-xs">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <p className="text-[10px] text-slate-400">
                        {t.avgCostWac}
                      </p>
                      <p className="font-mono font-semibold text-slate-200">
                        {formatMMK(p.defaultCostPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">
                        {t.unitMargin}
                      </p>
                      <p
                        className={`font-mono font-semibold ${
                          unitProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {unitProfit >= 0 ? "+" : ""}
                        {formatMMK(unitProfit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">
                        {isMy ? "တန်ဖိုး" : "Value"}
                      </p>
                      <p className="font-mono font-semibold text-slate-200">
                        {formatMMK(p.stockValue)}
                      </p>
                    </div>
                  </div>

                  {(p.barcode || p.expiryDate || p.wholesaleMinQty) && (
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-slate-400">
                      {p.barcode && (
                        <span className="px-2 py-0.5 rounded-md bg-[#171B2B] border border-[#2C334D] text-sky-300">
                          Barcode: {p.barcode}
                        </span>
                      )}
                      {p.expiryDate && (
                        <span className="px-2 py-0.5 rounded-md bg-[#171B2B] border border-[#2C334D]">
                          Exp: {p.expiryDate}
                        </span>
                      )}
                      {p.wholesaleMinQty && (
                        <span className="px-2 py-0.5 rounded-md bg-[#171B2B] border border-[#2C334D] text-sky-300">
                          Min WS: {p.wholesaleMinQty}+
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    {!p.isArchived ? (
                      <button
                        type="button"
                        onClick={() => onStockIn(p.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <ArrowDownToLine className="w-3.5 h-3.5" />
                        <span>+ {t.stockIn}</span>
                      </button>
                    ) : (
                      <span className="text-slate-500">{t.archived}</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(p)}
                        className="p-2 rounded-xl bg-[#171B2B] text-slate-200 border border-[#2C334D]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => onArchiveToggle(p)}
                        className="p-2 rounded-xl bg-[#171B2B] text-amber-300 border border-[#2C334D]"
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
                        onClick={() => onDelete(p)}
                        className="p-2 rounded-xl bg-[#171B2B] text-rose-400 border border-[#2C334D]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
