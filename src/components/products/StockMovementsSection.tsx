"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  deleteStockInAction,
  deleteStockAdjustmentAction,
} from "@/actions/stock.actions";
import { useLanguage } from "@/lib/i18n";
import PaginationBar from "@/components/shared/PaginationBar";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMMK } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import type { StockMovementRow } from "./types";
import { Trash2 } from "lucide-react";

export default function StockMovementsSection({
  movements,
}: {
  movements: StockMovementRow[];
}) {
  const { lang, t } = useLanguage();
  const isMy = lang === "my";

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isPending, startTransition] = useTransition();

  const totalPages = Math.max(1, Math.ceil(movements.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = movements.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  return (
    <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3.5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-base text-white">{t.recentMovements}</h2>
        <span className="font-mono text-xs text-slate-400">
          {movements.length}
        </span>
      </div>

      {movements.length === 0 ? (
        <p className="text-xs text-slate-400 py-4 text-center">
          {t.noMovements}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto -mx-2 px-2">
            <Table>
              <TableHeader>
                <TableRow className="border-[#262C42] hover:bg-transparent">
                  <TableHead className="text-slate-400 text-xs">
                    {isMy ? "ရက်စွဲ" : "Date"}
                  </TableHead>
                  <TableHead className="text-slate-400 text-xs">
                    {isMy ? "ပစ္စည်းနှင့် အကြောင်းအရာ" : "Product & Note"}
                  </TableHead>
                  <TableHead className="text-right text-slate-400 text-xs">
                    {isMy ? "အရေအတွက်" : "Qty"}
                  </TableHead>
                  <TableHead className="text-right text-slate-400 text-xs w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((mv) => (
                  <TableRow
                    key={`${mv.kind}-${mv.id}`}
                    className="border-[#252B42] hover:bg-[#1C2134]"
                  >
                    <TableCell className="text-xs text-slate-400 whitespace-nowrap py-2.5">
                      {formatDateShort(mv.date)}
                    </TableCell>
                    <TableCell className="py-2.5 whitespace-normal">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-xs sm:text-sm text-white">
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
                      {(mv.supplierName || mv.unitCost !== null || mv.note) && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {[
                            mv.supplierName,
                            mv.unitCost !== null
                              ? `@ ${formatMMK(mv.unitCost)}`
                              : null,
                            mv.note,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs sm:text-sm font-bold py-2.5">
                      <span
                        className={
                          mv.quantity >= 0
                            ? "text-emerald-400"
                            : "text-rose-400"
                        }
                      >
                        {mv.quantity >= 0 ? `+${mv.quantity}` : mv.quantity}{" "}
                        {mv.unit}
                      </span>
                    </TableCell>
                    <TableCell className="text-right py-2.5">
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
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <PaginationBar
            page={safePage}
            totalPages={totalPages}
            totalItems={movements.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            isMy={isMy}
          />
        </>
      )}
    </div>
  );
}
