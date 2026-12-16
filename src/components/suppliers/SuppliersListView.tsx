"use client";

import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { ViewMode } from "@/components/shared/ViewModeToggle";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMMK } from "@/lib/constants";
import type { SupplierSummary } from "./types";
import { Phone, ArrowUpRight, Archive, RotateCcw } from "lucide-react";

type Props = {
  suppliers: SupplierSummary[];
  viewMode: ViewMode;
  isPending: boolean;
  onPay: (supplier: SupplierSummary) => void;
  onArchiveToggle: (supplier: SupplierSummary) => void;
};

export default function SuppliersListView({
  suppliers,
  viewMode,
  isPending,
  onPay,
  onArchiveToggle,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);

  if (suppliers.length === 0) {
    return (
      <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
        <p className="text-sm text-slate-400">
          {isMy ? "ပစ္စည်းသွင်းသူစာရင်း မတွေ့ပါ။" : "No suppliers found."}
        </p>
      </div>
    );
  }

  function renderDueBadge(s: SupplierSummary) {
    return (
      <Badge
        variant="outline"
        className={`font-mono ${
          s.balanceDue > 0
            ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
            : s.balanceDue < 0
              ? "bg-sky-500/15 text-sky-300 border-sky-500/40"
              : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
        }`}
      >
        {s.balanceDue > 0
          ? `${isMy ? "ပေးရန်ကျန်" : "Due"}: ${formatMMK(s.balanceDue)}`
          : s.balanceDue < 0
            ? `${isMy ? "ကြိုပေးငွေ" : "Advance"}: ${formatMMK(Math.abs(s.balanceDue))}`
            : isMy
              ? "ရှင်းပြီး"
              : "Settled"}
      </Badge>
    );
  }

  if (viewMode === "card") {
    return (
      <div className="space-y-3">
        {suppliers.map((s) => (
          <div
            key={s.id}
            className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/50 rounded-3xl p-4 sm:p-5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/suppliers/${s.id}`}
                  className="font-bold text-base text-white hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
                >
                  <span>{s.name}</span>
                  <ArrowUpRight className="w-4 h-4 text-rose-400 shrink-0" />
                </Link>
                {renderDueBadge(s)}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                {s.phone && (
                  <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                    <Phone className="w-3 h-3 text-rose-400" />
                    {s.phone}
                  </span>
                )}
                <span>
                  {isMy ? "အဝယ်စုစုပေါင်း" : "Purchases"}:{" "}
                  <strong className="font-mono text-slate-200">
                    {formatMMK(s.totalPurchased)}
                  </strong>
                </span>
                <span>
                  {isMy ? "ပေးချေပြီး" : "Paid"}:{" "}
                  <strong className="font-mono text-emerald-300">
                    {formatMMK(s.totalPaid)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto shrink-0">
              {!s.isArchived && (
                <button
                  type="button"
                  onClick={() => onPay(s)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
                >
                  {isMy ? "ငွေပေးချေမည်" : "Record Payment"}
                </button>
              )}

              <Link
                href={`/suppliers/${s.id}`}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
              >
                {isMy ? "စာရင်းချုပ်" : "Ledger"}
              </Link>

              <button
                type="button"
                disabled={isPending}
                onClick={() => onArchiveToggle(s)}
                className="p-2 rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-300 hover:text-amber-300 border border-[#2C334D] transition-colors"
                title={
                  s.isArchived
                    ? isMy
                      ? "ပြန်ဖွင့်မည်"
                      : "Restore"
                    : isMy
                      ? "ပိတ်သိမ်းမည်"
                      : "Archive"
                }
              >
                {s.isArchived ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <Archive className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        ))}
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
                {isMy ? "ပစ္စည်းသွင်းသူ" : "Supplier"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "အဝယ်စုစုပေါင်း" : "Purchases"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "ပေးချေပြီး" : "Total Paid"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "ပေးရန်ကျန်ငွေ" : "Payable Due"}
              </TableHead>
              <TableHead className="text-right text-slate-400 pr-4">
                {isMy ? "လုပ်ဆောင်ချက်" : "Actions"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.map((s) => (
              <TableRow
                key={s.id}
                className="border-[#262C42] hover:bg-[#1C2134]"
              >
                <TableCell className="pl-4 py-3">
                  <Link
                    href={`/suppliers/${s.id}`}
                    className="font-bold text-white hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
                  >
                    {s.name}
                    <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
                  </Link>
                  {s.phone && (
                    <p className="font-mono text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" />
                      {s.phone}
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-slate-200 py-3">
                  {formatMMK(s.openingBalance + s.totalPurchased)}
                </TableCell>
                <TableCell className="text-right font-mono text-emerald-300 py-3">
                  {formatMMK(s.totalPaid)}
                </TableCell>
                <TableCell className="text-right py-3">
                  {renderDueBadge(s)}
                </TableCell>
                <TableCell className="text-right pr-4 py-3">
                  <div className="inline-flex items-center gap-1.5">
                    {!s.isArchived && (
                      <button
                        type="button"
                        onClick={() => onPay(s)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
                      >
                        {isMy ? "ငွေပေးချေမည်" : "Pay"}
                      </button>
                    )}
                    <Link
                      href={`/suppliers/${s.id}`}
                      className="inline-flex items-center justify-center h-8 px-3 rounded-xl text-xs font-medium bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
                    >
                      {isMy ? "စာရင်းချုပ်" : "Ledger"}
                    </Link>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onArchiveToggle(s)}
                      className="p-2 rounded-xl text-slate-400 hover:text-amber-300 hover:bg-[#232940] transition-colors"
                      title={
                        s.isArchived
                          ? isMy
                            ? "ပြန်ဖွင့်မည်"
                            : "Restore"
                          : isMy
                            ? "ပိတ်သိမ်းမည်"
                            : "Archive"
                      }
                    >
                      {s.isArchived ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* MOBILE COMPACT 3-COLUMN EXPANDABLE TABLE */}
      <div className="md:hidden bg-[#171B2B] border border-[#2C334D] rounded-3xl overflow-hidden divide-y divide-[#252B42]">
        <div className="grid grid-cols-12 gap-2 px-3.5 py-2.5 bg-[#111420] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="col-span-5">{isMy ? "ပေးသွင်းသူ" : "Supplier"}</span>
          <span className="col-span-3 text-right">
            {isMy ? "အဝယ်" : "Bought"}
          </span>
          <span className="col-span-4 text-right">
            {isMy ? "ပေးရန်ကျန်" : "Due"}
          </span>
        </div>

        {suppliers.map((s) => {
          const isExpanded = expandedMobileId === s.id;
          return (
            <div key={s.id}>
              <button
                type="button"
                onClick={() => setExpandedMobileId(isExpanded ? null : s.id)}
                className={`w-full grid grid-cols-12 gap-2 items-center px-3.5 py-3 text-left transition-colors ${
                  isExpanded ? "bg-[#1C2236]" : "active:bg-[#1C2134]"
                }`}
              >
                <div className="col-span-5 min-w-0">
                  <p className="font-semibold text-xs text-white truncate">
                    {s.name}
                  </p>
                  {s.phone && (
                    <p className="font-mono text-[10px] text-slate-400 truncate mt-0.5">
                      {s.phone}
                    </p>
                  )}
                </div>

                <div className="col-span-3 text-right font-mono text-[11px] text-slate-300 truncate">
                  {formatMMK(s.openingBalance + s.totalPurchased)}
                </div>

                <div className="col-span-4 text-right">
                  <span
                    className={`font-mono text-xs font-bold ${
                      s.balanceDue > 0
                        ? "text-amber-300"
                        : s.balanceDue < 0
                          ? "text-sky-300"
                          : "text-emerald-400"
                    }`}
                  >
                    {s.balanceDue > 0
                      ? formatMMK(s.balanceDue)
                      : s.balanceDue < 0
                        ? `-${formatMMK(Math.abs(s.balanceDue))}`
                        : isMy
                          ? "ရှင်းပြီး"
                          : "Settled"}
                  </span>
                </div>
              </button>

              {isExpanded && (
                <div className="px-3.5 pb-3.5 pt-2.5 bg-[#121624] border-t border-[#252B42] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      {isMy ? "ပေးချေပြီးငွေ" : "Total Paid"}:{" "}
                      <strong className="font-mono text-emerald-300">
                        {formatMMK(s.totalPaid)}
                      </strong>
                    </span>
                    {s.note && (
                      <span className="truncate max-w-40">{s.note}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {!s.isArchived && (
                      <button
                        type="button"
                        onClick={() => onPay(s)}
                        className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-xs font-semibold"
                      >
                        {isMy ? "ငွေပေးချေမည်" : "Pay"}
                      </button>
                    )}
                    <Link
                      href={`/suppliers/${s.id}`}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#171B2B] text-slate-200 border border-[#2C334D] text-xs font-semibold text-center"
                    >
                      {isMy ? "စာရင်းချုပ်" : "Ledger"}
                    </Link>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onArchiveToggle(s)}
                      className="p-2 rounded-xl bg-[#171B2B] text-amber-300 border border-[#2C334D]"
                    >
                      {s.isArchived ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </button>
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
