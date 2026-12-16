"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { ViewMode } from "@/components/shared/ViewModeToggle";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMMK, getPaymentMethodMeta } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import type { ExpenseRow } from "./types";
import { Receipt, Trash2, Calendar } from "lucide-react";

type Props = {
  expenses: ExpenseRow[];
  viewMode: ViewMode;
  isPending: boolean;
  onDelete: (id: string) => void;
};

export default function ExpensesListView({
  expenses,
  viewMode,
  isPending,
  onDelete,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);

  if (expenses.length === 0) {
    return (
      <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center space-y-2">
        <Receipt className="w-8 h-8 text-rose-400 mx-auto" />
        <p className="text-sm text-slate-400">
          {isMy
            ? "အသုံးစရိတ် မှတ်တမ်း မရှိသေးပါ။"
            : "No expenses recorded yet."}
        </p>
      </div>
    );
  }

  if (viewMode === "card") {
    return (
      <div className="space-y-3">
        {expenses.map((exp) => {
          const payMeta = getPaymentMethodMeta(exp.paymentMethod);
          return (
            <div
              key={exp.id}
              className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/45 rounded-2xl p-4 flex items-center justify-between gap-3 transition-all"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-white">
                    {exp.title}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${payMeta.badgeClass}`}
                  >
                    {payMeta.shortLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-300 flex flex-wrap items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-rose-400" />
                  <span>{formatDateShort(exp.date)}</span>
                  {exp.note && (
                    <span className="text-slate-400">• {exp.note}</span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono font-bold text-sm text-rose-300">
                  -{formatMMK(exp.amount)}
                </span>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => onDelete(exp.id)}
                  className="p-2 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                  title={isMy ? "ဖျက်မည်" : "Delete"}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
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
                {isMy ? "ရက်စွဲ" : "Date"}
              </TableHead>
              <TableHead className="text-slate-400">
                {isMy ? "အသုံးစရိတ် ခေါင်းစဉ်" : "Title & Note"}
              </TableHead>
              <TableHead className="text-slate-400">
                {isMy ? "ငွေပေးချေမှု" : "Paid Via"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "ငွေပမာဏ" : "Amount"}
              </TableHead>
              <TableHead className="text-right text-slate-400 pr-4 w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.map((exp) => {
              const payMeta = getPaymentMethodMeta(exp.paymentMethod);
              return (
                <TableRow
                  key={exp.id}
                  className="border-[#262C42] hover:bg-[#1C2134]"
                >
                  <TableCell className="pl-4 py-3 text-xs text-slate-300 whitespace-nowrap">
                    {formatDateShort(exp.date)}
                  </TableCell>
                  <TableCell className="py-3 whitespace-normal max-w-sm">
                    <p className="font-semibold text-sm text-white">
                      {exp.title}
                    </p>
                    {exp.note && (
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {exp.note}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="py-3">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${payMeta.badgeClass}`}
                    >
                      {payMeta.shortLabel}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-sm text-rose-300 py-3">
                    -{formatMMK(exp.amount)}
                  </TableCell>
                  <TableCell className="text-right pr-4 py-3">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onDelete(exp.id)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                      title={isMy ? "ဖျက်မည်" : "Delete"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
          <span className="col-span-6">{isMy ? "ခေါင်းစဉ်" : "Expense"}</span>
          <span className="col-span-2 text-center">
            {isMy ? "အကောင့်" : "Via"}
          </span>
          <span className="col-span-4 text-right">
            {isMy ? "ငွေပမာဏ" : "Amount"}
          </span>
        </div>

        {expenses.map((exp) => {
          const payMeta = getPaymentMethodMeta(exp.paymentMethod);
          const isExpanded = expandedMobileId === exp.id;

          return (
            <div key={exp.id}>
              <button
                type="button"
                onClick={() => setExpandedMobileId(isExpanded ? null : exp.id)}
                className={`w-full grid grid-cols-12 gap-2 items-center px-3.5 py-3 text-left transition-colors ${
                  isExpanded ? "bg-[#1C2236]" : "active:bg-[#1C2134]"
                }`}
              >
                <div className="col-span-6 min-w-0">
                  <p className="font-semibold text-xs text-white truncate">
                    {exp.title}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {formatDateShort(exp.date)}
                  </p>
                </div>

                <div className="col-span-2 flex justify-center">
                  <span
                    className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${payMeta.badgeClass}`}
                  >
                    {payMeta.shortLabel}
                  </span>
                </div>

                <div className="col-span-4 text-right font-mono text-xs font-bold text-rose-300">
                  -{formatMMK(exp.amount)}
                </div>
              </button>

              {isExpanded && (
                <div className="px-3.5 pb-3 pt-2 bg-[#121624] border-t border-[#252B42] flex items-center justify-between gap-2 text-xs">
                  <p className="text-slate-400 text-[11px] truncate">
                    {exp.note || (isMy ? "မှတ်ချက်မရှိပါ" : "No note")}
                  </p>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onDelete(exp.id)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#171B2B] text-rose-400 border border-[#2C334D] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{isMy ? "ဖျက်မည်" : "Delete"}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
