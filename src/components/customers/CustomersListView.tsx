"use client";

import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { ViewMode } from "@/components/shared/ViewModeToggle";
import { Button } from "@/components/ui/button";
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
import type { CustomerSummary } from "./types";
import { Phone, ArrowUpRight, Archive, RotateCcw } from "lucide-react";

type Props = {
  customers: CustomerSummary[];
  viewMode: ViewMode;
  isPending: boolean;
  onReceivePayment: (customer: CustomerSummary) => void;
  onArchiveToggle: (customer: CustomerSummary) => void;
};

export default function CustomersListView({
  customers,
  viewMode,
  isPending,
  onReceivePayment,
  onArchiveToggle,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);

  if (customers.length === 0) {
    return (
      <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
        <CardContent className="p-10 text-center text-sm text-slate-400">
          {isMy ? "ဝယ်သူစာရင်း မတွေ့ပါ။" : "No customers found."}
        </CardContent>
      </Card>
    );
  }

  if (viewMode === "card") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {customers.map((c) => (
          <Card
            key={c.id}
            className="bg-[#171B2B] border-[#2C334D] hover:border-rose-500/45 rounded-3xl transition-all"
          >
            <CardContent className="p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/customers/${c.id}`}
                    className="font-bold text-white hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
                  >
                    <span className="truncate">{c.name}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>
                  {c.phone && (
                    <p className="font-mono text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" />
                      {c.phone}
                    </p>
                  )}
                </div>

                <Badge
                  variant="outline"
                  className={`font-mono shrink-0 ${
                    c.balanceDue > 0
                      ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                      : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  }`}
                >
                  {c.balanceDue > 0
                    ? `${isMy ? "ကျန်" : "Due"}: ${formatMMK(c.balanceDue)}`
                    : isMy
                      ? "ရှင်းပြီး"
                      : "Settled"}
                </Badge>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-[#252B42]">
                <span>
                  {isMy ? "ဝယ်ယူငွေ" : "Taken"}:{" "}
                  <strong className="font-mono text-slate-200">
                    {formatMMK(c.openingBalance + c.totalOrdered)}
                  </strong>
                </span>
                <span>
                  {isMy ? "ပေးချေပြီး" : "Paid"}:{" "}
                  <strong className="font-mono text-emerald-300">
                    {formatMMK(c.totalPaid)}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {!c.isArchived && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onReceivePayment(c)}
                    className="flex-1 rounded-xl text-xs bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35"
                  >
                    {isMy ? "ငွေလက်ခံမည်" : "Receive Payment"}
                  </Button>
                )}
                <Link
                  href={`/customers/${c.id}`}
                  className="flex-1 inline-flex items-center justify-center h-8 px-3 rounded-xl text-xs font-medium bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
                >
                  {isMy ? "စာရင်းကြည့်ရန်" : "View Ledger"}
                </Link>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => onArchiveToggle(c)}
                  className="h-8 w-8 rounded-xl text-slate-400 hover:text-amber-300 hover:bg-[#232940] shrink-0"
                  title={
                    c.isArchived
                      ? isMy
                        ? "ပြန်ဖွင့်မည်"
                        : "Restore"
                      : isMy
                        ? "ပိတ်သိမ်းမည်"
                        : "Archive"
                  }
                >
                  {c.isArchived ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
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
                {isMy ? "ဝယ်သူအမည်" : "Customer"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "ဝယ်ယူငွေ စုစုပေါင်း" : "Total Taken"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "ပေးချေပြီးငွေ" : "Total Paid"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "လက်ကျန်အကြွေး" : "Balance Due"}
              </TableHead>
              <TableHead className="text-right text-slate-400 pr-4">
                {isMy ? "လုပ်ဆောင်ချက်" : "Actions"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customers.map((c) => (
              <TableRow
                key={c.id}
                className="border-[#262C42] hover:bg-[#1C2134]"
              >
                <TableCell className="pl-4 py-3">
                  <Link
                    href={`/customers/${c.id}`}
                    className="font-bold text-white hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
                  >
                    {c.name}
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                  {c.phone && (
                    <p className="font-mono text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" />
                      {c.phone}
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-slate-200 py-3">
                  {formatMMK(c.openingBalance + c.totalOrdered)}
                </TableCell>
                <TableCell className="text-right font-mono text-emerald-300 py-3">
                  {formatMMK(c.totalPaid)}
                </TableCell>
                <TableCell className="text-right py-3">
                  <Badge
                    variant="outline"
                    className={`font-mono ${
                      c.balanceDue > 0
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    }`}
                  >
                    {c.balanceDue > 0
                      ? formatMMK(c.balanceDue)
                      : isMy
                        ? "ရှင်းပြီး"
                        : "Settled"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right pr-4 py-3">
                  <div className="inline-flex items-center gap-1.5">
                    {!c.isArchived && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onReceivePayment(c)}
                        className="rounded-xl text-xs bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35"
                      >
                        {isMy ? "ငွေလက်ခံမည်" : "Receive Payment"}
                      </Button>
                    )}
                    <Link
                      href={`/customers/${c.id}`}
                      className="inline-flex items-center justify-center h-8 px-3 rounded-xl text-xs font-medium bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
                    >
                      {isMy ? "စာရင်းချုပ်" : "Ledger"}
                    </Link>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => onArchiveToggle(c)}
                      className="h-8 w-8 rounded-xl text-slate-400 hover:text-amber-300 hover:bg-[#232940]"
                      title={
                        c.isArchived
                          ? isMy
                            ? "ပြန်ဖွင့်မည်"
                            : "Restore"
                          : isMy
                            ? "ပိတ်သိမ်းမည်"
                            : "Archive"
                      }
                    >
                      {c.isArchived ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </Button>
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
          <span className="col-span-5">{isMy ? "ဝယ်သူ" : "Customer"}</span>
          <span className="col-span-3 text-right">
            {isMy ? "ဝယ်ယူငွေ" : "Taken"}
          </span>
          <span className="col-span-4 text-right">
            {isMy ? "ကျန်ငွေ" : "Due"}
          </span>
        </div>

        {customers.map((c) => {
          const isExpanded = expandedMobileId === c.id;
          return (
            <div key={c.id}>
              <button
                type="button"
                onClick={() => setExpandedMobileId(isExpanded ? null : c.id)}
                className={`w-full grid grid-cols-12 gap-2 items-center px-3.5 py-3 text-left transition-colors ${
                  isExpanded ? "bg-[#1C2236]" : "active:bg-[#1C2134]"
                }`}
              >
                <div className="col-span-5 min-w-0">
                  <p className="font-semibold text-xs text-white truncate">
                    {c.name}
                  </p>
                  {c.phone && (
                    <p className="font-mono text-[10px] text-slate-400 truncate mt-0.5">
                      {c.phone}
                    </p>
                  )}
                </div>

                <div className="col-span-3 text-right font-mono text-[11px] text-slate-300 truncate">
                  {formatMMK(c.openingBalance + c.totalOrdered)}
                </div>

                <div className="col-span-4 text-right">
                  <span
                    className={`font-mono text-xs font-bold ${
                      c.balanceDue > 0 ? "text-amber-300" : "text-emerald-400"
                    }`}
                  >
                    {c.balanceDue > 0
                      ? formatMMK(c.balanceDue)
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
                        {formatMMK(c.totalPaid)}
                      </strong>
                    </span>
                    {c.note && (
                      <span className="truncate max-w-40">{c.note}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {!c.isArchived && (
                      <button
                        type="button"
                        onClick={() => onReceivePayment(c)}
                        className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-xs font-semibold"
                      >
                        {isMy ? "ငွေလက်ခံမည်" : "Receive"}
                      </button>
                    )}
                    <Link
                      href={`/customers/${c.id}`}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#171B2B] text-slate-200 border border-[#2C334D] text-xs font-semibold text-center"
                    >
                      {isMy ? "စာရင်းချုပ်" : "Ledger"}
                    </Link>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onArchiveToggle(c)}
                      className="p-2 rounded-xl bg-[#171B2B] text-amber-300 border border-[#2C334D]"
                    >
                      {c.isArchived ? (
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
