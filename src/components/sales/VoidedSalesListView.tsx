"use client";

import Link from "next/link";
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
import { formatMMK, getPaymentMethodMeta } from "@/lib/constants";
import { formatDateShort, formatDateTime } from "@/lib/date";
import type { VoidedSaleOrderRow } from "./types";
import { Ban, Calendar, Clock } from "lucide-react";

type Props = {
  orders: VoidedSaleOrderRow[];
  viewMode: ViewMode;
};

export default function VoidedSalesListView({ orders, viewMode }: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);

  if (orders.length === 0) {
    return (
      <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
        <CardContent className="p-8 text-center space-y-2">
          <Ban className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-400">
            {isMy
              ? "ပယ်ဖျက်ထားသော ဘောင်ချာ မရှိသေးပါ။"
              : "No voided vouchers match your current filter."}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (viewMode === "card") {
    return (
      <div className="space-y-3">
        {orders.map((order) => {
          const payMeta = getPaymentMethodMeta(order.paymentMethod);

          return (
            <Card
              key={order.id}
              className="bg-[#151826] border-rose-500/30 rounded-3xl"
            >
              <CardContent className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-400 line-through">
                      #{order.id.slice(-6).toUpperCase()}
                    </span>
                    <Badge
                      variant="outline"
                      className="text-[10px] bg-rose-500/15 text-rose-300 border-rose-500/40"
                    >
                      {isMy ? "ပယ်ဖျက်ပြီး" : "VOIDED"}
                    </Badge>
                    <Link
                      href={`/customers/${order.customerId}`}
                      className="text-xs font-semibold text-slate-200 hover:text-rose-300 bg-[#0F121D] border border-[#282F47] px-2.5 py-0.5 rounded-full transition-colors"
                    >
                      {order.customerName}
                    </Link>
                    {order.paymentMethod && (
                      <Badge
                        variant="outline"
                        className={`text-[10px] opacity-75 ${payMeta.badgeClass}`}
                      >
                        {payMeta.shortLabel}
                      </Badge>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-base text-slate-300 line-through">
                      {formatMMK(order.totalAmount)}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {isMy ? "မူလပေးချေငွေ" : "Paid"}:{" "}
                      {formatMMK(order.paidAmount)}
                    </p>
                  </div>
                </div>

                {/* Dates */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-500" />
                    {isMy ? "မူလရက်စွဲ" : "Sale Date"}:{" "}
                    {formatDateShort(order.orderDate)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-300/90">
                    <Clock className="w-3 h-3" />
                    {isMy ? "ပယ်ဖျက်ချိန်" : "Voided"}:{" "}
                    {formatDateTime(order.deletedAt)}
                  </span>
                </div>

                {/* Void Reason Box */}
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs flex items-start gap-2">
                  <Ban className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-semibold text-rose-300 mr-1.5">
                      {isMy ? "အကြောင်းအရင်း:" : "Void Reason:"}
                    </span>
                    <span className="text-rose-100 break-words">
                      {order.voidReason ||
                        (isMy ? "မှတ်ချက်မပါရှိပါ" : "No reason recorded")}
                    </span>
                  </div>
                </div>

                {/* Line Items Summary */}
                <div className="pt-2 border-t border-[#252B42] space-y-1">
                  {order.items.map((it) => {
                    const ret = it.returnedQty ?? 0;
                    const netQty = Math.max(0, it.quantity - ret);
                    return (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 text-xs text-slate-400"
                      >
                        <span className="truncate">
                          {it.productName}{" "}
                          <span className="font-mono">
                            ×{netQty} {it.unit || "pcs"}
                          </span>
                          {ret > 0 && (
                            <span className="ml-1 text-[11px] text-amber-300/80">
                              ({isMy ? "ပြန်သွင်း" : "Ret"}: {ret})
                            </span>
                          )}
                        </span>
                        <span className="font-mono shrink-0">
                          {formatMMK(it.total)}
                        </span>
                      </div>
                    );
                  })}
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
                {isMy ? "ဘောင်ချာ / မူလရက်" : "Voucher / Date"}
              </TableHead>
              <TableHead className="text-slate-400">
                {isMy ? "ဝယ်သူနှင့် ပစ္စည်းများ" : "Customer & Items"}
              </TableHead>
              <TableHead className="text-slate-400">
                {isMy ? "ပယ်ဖျက်သည့်အကြောင်းအရင်း" : "Void Reason & Time"}
              </TableHead>
              <TableHead className="text-right text-slate-400 pr-4">
                {isMy ? "မူလတန်ဖိုး" : "Original Total"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => {
              const itemSummary = order.items
                .map((it) => {
                  const netQty = Math.max(
                    0,
                    it.quantity - (it.returnedQty ?? 0),
                  );
                  return `${it.productName} ×${netQty}`;
                })
                .join(", ");

              return (
                <TableRow
                  key={order.id}
                  className="border-[#262C42] hover:bg-[#1C2134]"
                >
                  <TableCell className="pl-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-slate-400 line-through">
                        #{order.id.slice(-6).toUpperCase()}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-[9px] bg-rose-500/15 text-rose-300 border-rose-500/40 px-1.5 py-0"
                      >
                        {isMy ? "ပယ်ဖျက်" : "VOID"}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {formatDateShort(order.orderDate)}
                    </p>
                  </TableCell>

                  <TableCell className="py-3 whitespace-normal max-w-56">
                    <Link
                      href={`/customers/${order.customerId}`}
                      className="font-semibold text-sm text-slate-200 hover:text-rose-300 transition-colors"
                    >
                      {order.customerName}
                    </Link>
                    <p
                      className="text-xs text-slate-500 mt-0.5 line-clamp-1"
                      title={itemSummary}
                    >
                      {itemSummary}
                    </p>
                  </TableCell>

                  <TableCell className="py-3 whitespace-normal max-w-xs">
                    <p className="text-xs font-medium text-rose-200 break-words">
                      {order.voidReason ||
                        (isMy ? "မှတ်ချက်မပါရှိပါ" : "No reason recorded")}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(order.deletedAt)}
                    </p>
                  </TableCell>

                  <TableCell className="text-right pr-4 py-3 whitespace-nowrap">
                    <p className="font-mono text-sm font-bold text-slate-400 line-through">
                      {formatMMK(order.totalAmount)}
                    </p>
                    {order.paidAmount > 0 && (
                      <p className="font-mono text-[10px] text-slate-500">
                        {isMy ? "မူလပေးငွေ" : "Paid"}:{" "}
                        {formatMMK(order.paidAmount)}
                      </p>
                    )}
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
          <span className="col-span-5">
            {isMy ? "ဝယ်သူ / ဘောင်ချာ" : "Customer / #"}
          </span>
          <span className="col-span-4">{isMy ? "အကြောင်းအရင်း" : "Reason"}</span>
          <span className="col-span-3 text-right">
            {isMy ? "တန်ဖိုး" : "Total"}
          </span>
        </div>

        {orders.map((order) => {
          const isExpanded = expandedMobileId === order.id;

          return (
            <div key={order.id}>
              <button
                type="button"
                onClick={() =>
                  setExpandedMobileId(isExpanded ? null : order.id)
                }
                className={`w-full grid grid-cols-12 gap-2 items-center px-3.5 py-3 text-left transition-colors ${
                  isExpanded ? "bg-[#1C2236]" : "active:bg-[#1C2134]"
                }`}
              >
                <div className="col-span-5 min-w-0">
                  <p className="font-semibold text-xs text-slate-200 truncate">
                    {order.customerName}
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                    #{order.id.slice(-5).toUpperCase()} •{" "}
                    {formatDateShort(order.orderDate)}
                  </p>
                </div>

                <div className="col-span-4 min-w-0">
                  <p className="text-[11px] text-rose-300 truncate">
                    {order.voidReason || (isMy ? "မှတ်ချက်မရှိ" : "No reason")}
                  </p>
                </div>

                <div className="col-span-3 text-right min-w-0">
                  <p className="font-mono text-xs font-bold text-slate-400 line-through truncate">
                    {formatMMK(order.totalAmount)}
                  </p>
                </div>
              </button>

              {isExpanded && (
                <div className="px-3.5 pb-3.5 pt-2.5 bg-[#121624] border-t border-[#252B42] space-y-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1">
                    <p className="text-[11px] text-rose-100 break-words">
                      <span className="font-semibold text-rose-300 mr-1">
                        {isMy ? "အကြောင်းအရင်း:" : "Reason:"}
                      </span>
                      {order.voidReason ||
                        (isMy ? "မှတ်ချက်မပါရှိပါ" : "No reason recorded")}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {isMy ? "ပယ်ဖျက်ချိန်" : "Voided"}:{" "}
                      {formatDateTime(order.deletedAt)}
                    </p>
                  </div>

                  <div className="space-y-1">
                    {order.items.map((it) => {
                      const ret = it.returnedQty ?? 0;
                      const netQty = Math.max(0, it.quantity - ret);
                      return (
                        <div
                          key={it.id}
                          className="flex items-center justify-between gap-2 text-[11px] text-slate-400"
                        >
                          <span className="truncate">
                            {it.productName}{" "}
                            <span className="font-mono">
                              ×{netQty} {it.unit || "pcs"}
                            </span>
                            {ret > 0 && (
                              <span className="ml-1 text-amber-300/80">
                                (-{ret})
                              </span>
                            )}
                          </span>
                          <span className="font-mono shrink-0">
                            {formatMMK(it.total)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#252B42] text-[11px]">
                    <Link
                      href={`/customers/${order.customerId}`}
                      className="text-rose-300 underline font-medium"
                    >
                      {order.customerName}
                    </Link>
                    <span className="font-mono text-slate-400">
                      {isMy ? "မူလပေးငွေ" : "Paid"}:{" "}
                      {formatMMK(order.paidAmount)}
                    </span>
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