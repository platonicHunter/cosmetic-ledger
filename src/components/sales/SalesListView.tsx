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
import { formatMMK, getPaymentMethodMeta } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import type { SaleOrderRow } from "./types";
import {
  ShoppingBag,
  Trash2,
  Calendar,
  Receipt,
  Truck,
  RotateCcw,
} from "lucide-react";

type Props = {
  orders: SaleOrderRow[];
  viewMode: ViewMode;
  onReturn: (order: SaleOrderRow) => void;
  onVoucher: (order: SaleOrderRow) => void;
  onVoid: (order: SaleOrderRow) => void;
};

export default function SalesListView({
  orders,
  viewMode,
  onReturn,
  onVoucher,
  onVoid,
}: Props) {
  const { lang } = useLanguage();
  const isMy = lang === "my";
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);

  function getStatusLabel(status: string) {
    if (status === "PAID") return isMy ? "ငွေချေပြီး" : "PAID";
    if (status === "PARTIAL") return isMy ? "တစ်ဝက်ပေး" : "PARTIAL";
    return isMy ? "အကြွေး" : "UNPAID";
  }

  function getStatusBadgeClass(status: string) {
    if (status === "PAID") {
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/35";
    }
    if (status === "PARTIAL") {
      return "bg-amber-500/15 text-amber-300 border-amber-500/35";
    }
    return "bg-rose-500/15 text-rose-300 border-rose-500/35";
  }

  if (orders.length === 0) {
    return (
      <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
        <CardContent className="p-8 text-center space-y-2">
          <ShoppingBag className="w-8 h-8 text-rose-400 mx-auto" />
          <p className="text-sm text-slate-400">
            {isMy
              ? "ရှာဖွေထားသော စာရင်းနှင့် ကိုက်ညီသည့် အရောင်းမှတ်တမ်း မရှိပါ။"
              : "No sales records match your current filter."}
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
          const balanceDue = Math.max(0, order.totalAmount - order.paidAmount);
          const hasReturnedItems = order.items.some(
            (it) => (it.returnedQty ?? 0) > 0,
          );
          const canReturnMore = order.items.some(
            (it) => it.quantity - (it.returnedQty ?? 0) > 0,
          );

          return (
            <Card
              key={order.id}
              className="bg-[#171B2B] hover:bg-[#1C2134] border-[#2C334D] hover:border-rose-500/50 rounded-3xl transition-all"
            >
              <CardContent className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-400">
                      #{order.id.slice(-6).toUpperCase()}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                      <Calendar className="w-3.5 h-3.5 text-rose-400" />
                      {formatDateShort(order.orderDate)}
                    </span>
                    <Link
                      href={`/customers/${order.customerId}`}
                      className="text-xs font-semibold text-slate-200 hover:text-rose-300 bg-[#0F121D] border border-[#282F47] px-2.5 py-0.5 rounded-full transition-colors"
                    >
                      {order.customerName}
                    </Link>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${getStatusBadgeClass(order.status)}`}
                    >
                      {getStatusLabel(order.status)}
                    </Badge>
                    {order.paymentMethod && (
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${payMeta.badgeClass}`}
                      >
                        {payMeta.shortLabel}
                      </Badge>
                    )}
                    {order.deliveryFee > 0 && (
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-sky-500/15 text-sky-300 border-sky-500/35"
                      >
                        <Truck className="w-3 h-3 mr-1" />
                        {isMy ? "ပို့ခ" : "Deli"}:{" "}
                        {formatMMK(order.deliveryFee)}
                      </Badge>
                    )}
                    {hasReturnedItems && (
                      <Badge
                        variant="outline"
                        className="text-[10px] bg-amber-500/15 text-amber-300 border-amber-500/35"
                      >
                        {isMy ? "ပြန်သွင်းရှိ" : "Returned"}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
                    <div className="text-right mr-1">
                      <p className="font-mono font-bold text-base text-white">
                        {formatMMK(order.totalAmount)}
                      </p>
                      <div className="flex items-center justify-end gap-2 font-mono text-xs">
                        {balanceDue > 0 && (
                          <span className="text-amber-300 font-semibold">
                            {isMy ? "ကျန်" : "Due"}: {formatMMK(balanceDue)}
                          </span>
                        )}
                        <span
                          className={`font-semibold ${
                            order.profit >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }`}
                        >
                          {order.profit > 0 ? "+" : ""}
                          {formatMMK(order.profit)} {isMy ? "အမြတ်" : "profit"}
                        </span>
                      </div>
                    </div>

                    {canReturnMore && (
                      <button
                        type="button"
                        onClick={() => onReturn(order)}
                        className="px-2.5 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-amber-300 border border-[#2C334D] hover:border-amber-500/45 inline-flex items-center gap-1 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isMy ? "ပြန်သွင်း" : "Return"}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onVoucher(order)}
                      className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-rose-300 border border-[#2C334D] hover:border-rose-500/45 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>{isMy ? "ဘောင်ချာ" : "Voucher"}</span>
                    </button>

                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => onVoid(order)}
                      className="h-9 w-9 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15"
                      title={isMy ? "ဘောင်ချာပယ်ဖျက်မည်" : "Void Sale"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Line Items Summary */}
                <div className="pt-2.5 border-t border-[#252B42] space-y-1.5">
                  {order.items.map((it) => {
                    const ret = it.returnedQty ?? 0;
                    const netQty = Math.max(0, it.quantity - ret);
                    const lineProfit = (it.unitPrice - it.unitCost) * netQty;
                    return (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-200 truncate">
                          {it.productName}{" "}
                          <span className="font-mono text-slate-400">
                            ×{netQty} {it.unit || "pcs"}
                          </span>
                          {ret > 0 && (
                            <span className="ml-1.5 font-mono text-[11px] text-amber-300">
                              ({isMy ? "ပြန်သွင်း" : "Returned"}: {ret})
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-3 shrink-0 font-mono">
                          <span className="text-slate-400">
                            {formatMMK(it.total)}
                          </span>
                          <span
                            className={
                              lineProfit >= 0
                                ? "text-emerald-400"
                                : "text-rose-400"
                            }
                          >
                            ({lineProfit > 0 ? "+" : ""}
                            {formatMMK(lineProfit)})
                          </span>
                        </div>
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
                {isMy ? "ဘောင်ချာ / ရက်စွဲ" : "Voucher / Date"}
              </TableHead>
              <TableHead className="text-slate-400">
                {isMy ? "ဝယ်သူနှင့် ပစ္စည်းများ" : "Customer & Items"}
              </TableHead>
              <TableHead className="text-slate-400">
                {isMy ? "ငွေချေမှု" : "Status"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "စုစုပေါင်း / ကျန်ငွေ" : "Total / Due"}
              </TableHead>
              <TableHead className="text-right text-slate-400">
                {isMy ? "အမြတ်" : "Profit"}
              </TableHead>
              <TableHead className="text-right text-slate-400 pr-4">
                {isMy ? "လုပ်ဆောင်ချက်" : "Actions"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => {
              const payMeta = getPaymentMethodMeta(order.paymentMethod);
              const balanceDue = Math.max(
                0,
                order.totalAmount - order.paidAmount,
              );
              const hasReturnedItems = order.items.some(
                (it) => (it.returnedQty ?? 0) > 0,
              );
              const canReturnMore = order.items.some(
                (it) => it.quantity - (it.returnedQty ?? 0) > 0,
              );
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
                    <p className="font-mono text-xs font-bold text-slate-200">
                      #{order.id.slice(-6).toUpperCase()}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatDateShort(order.orderDate)}
                    </p>
                  </TableCell>

                  <TableCell className="py-3 whitespace-normal max-w-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/customers/${order.customerId}`}
                        className="font-bold text-sm text-white hover:text-rose-300 transition-colors"
                      >
                        {order.customerName}
                      </Link>
                      {order.deliveryFee > 0 && (
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-sky-500/15 text-sky-300 border-sky-500/35"
                        >
                          <Truck className="w-2.5 h-2.5 mr-0.5" />
                          {formatMMK(order.deliveryFee)}
                        </Badge>
                      )}
                      {hasReturnedItems && (
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-amber-500/15 text-amber-300 border-amber-500/35"
                        >
                          {isMy ? "ပြန်သွင်းရှိ" : "Returned"}
                        </Badge>
                      )}
                    </div>
                    <p
                      className="text-xs text-slate-400 mt-0.5 line-clamp-1"
                      title={itemSummary}
                    >
                      {itemSummary}
                    </p>
                  </TableCell>

                  <TableCell className="py-3">
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${getStatusBadgeClass(order.status)}`}
                      >
                        {getStatusLabel(order.status)}
                      </Badge>
                      {order.paymentMethod && (
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${payMeta.badgeClass}`}
                        >
                          {payMeta.shortLabel}
                        </Badge>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="text-right py-3">
                    <p className="font-mono text-sm font-bold text-white">
                      {formatMMK(order.totalAmount)}
                    </p>
                    {balanceDue > 0 && (
                      <p className="font-mono text-[11px] font-semibold text-amber-300">
                        {isMy ? "ကျန်" : "Due"}: {formatMMK(balanceDue)}
                      </p>
                    )}
                  </TableCell>

                  <TableCell className="text-right py-3">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        order.profit >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {order.profit > 0 ? "+" : ""}
                      {formatMMK(order.profit)}
                    </span>
                  </TableCell>

                  <TableCell className="text-right pr-4 py-3">
                    <div className="inline-flex items-center gap-1">
                      {canReturnMore && (
                        <button
                          type="button"
                          onClick={() => onReturn(order)}
                          className="p-1.5 rounded-xl bg-[#0F121D] hover:bg-[#232940] text-amber-300 border border-[#2C334D] transition-colors"
                          title={isMy ? "ပစ္စည်းပြန်သွင်း" : "Sales Return"}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onVoucher(order)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#0F121D] hover:bg-[#232940] text-rose-300 border border-[#2C334D] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                        title={isMy ? "ဘောင်ချာ" : "Voucher"}
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{isMy ? "ဘောင်ချာ" : "Voucher"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onVoid(order)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                        title={isMy ? "ဘောင်ချာပယ်ဖျက်မည်" : "Void Sale"}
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
          <span className="col-span-5">
            {isMy ? "ဝယ်သူ / ရက်စွဲ" : "Customer / Date"}
          </span>
          <span className="col-span-3 text-center">
            {isMy ? "အခြေအနေ" : "Status"}
          </span>
          <span className="col-span-4 text-right">
            {isMy ? "စုစုပေါင်း" : "Total"}
          </span>
        </div>

        {orders.map((order) => {
          const payMeta = getPaymentMethodMeta(order.paymentMethod);
          const balanceDue = Math.max(0, order.totalAmount - order.paidAmount);
          const canReturnMore = order.items.some(
            (it) => it.quantity - (it.returnedQty ?? 0) > 0,
          );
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
                  <p className="font-semibold text-xs text-white truncate">
                    {order.customerName}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                    #{order.id.slice(-5).toUpperCase()} •{" "}
                    {formatDateShort(order.orderDate)}
                  </p>
                </div>

                <div className="col-span-3 flex flex-col items-center gap-0.5">
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${getStatusBadgeClass(order.status)}`}
                  >
                    {getStatusLabel(order.status)}
                  </span>
                  {order.paymentMethod && (
                    <span className="text-[9px] text-slate-400">
                      {payMeta.shortLabel}
                    </span>
                  )}
                </div>

                <div className="col-span-4 text-right min-w-0">
                  <p className="font-mono text-xs font-bold text-white truncate">
                    {formatMMK(order.totalAmount)}
                  </p>
                  {balanceDue > 0 ? (
                    <p className="font-mono text-[10px] text-amber-300 truncate">
                      {isMy ? "ကျန်" : "Due"} {formatMMK(balanceDue)}
                    </p>
                  ) : (
                    <p
                      className={`font-mono text-[10px] truncate ${
                        order.profit >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {order.profit > 0 ? "+" : ""}
                      {formatMMK(order.profit)}
                    </p>
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="px-3.5 pb-3.5 pt-2.5 bg-[#121624] border-t border-[#252B42] space-y-2.5 text-xs">
                  <div className="space-y-1">
                    {order.items.map((it) => {
                      const ret = it.returnedQty ?? 0;
                      const netQty = Math.max(0, it.quantity - ret);
                      return (
                        <div
                          key={it.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="text-slate-200 truncate">
                            {it.productName}{" "}
                            <span className="font-mono text-slate-400">
                              ×{netQty} {it.unit || "pcs"}
                            </span>
                            {ret > 0 && (
                              <span className="ml-1 text-amber-300">
                                (-{ret})
                              </span>
                            )}
                          </span>
                          <span className="font-mono text-slate-300 shrink-0">
                            {formatMMK(it.total)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#252B42] text-[11px]">
                    <Link
                      href={`/customers/${order.customerId}`}
                      className="text-rose-300 underline font-medium"
                    >
                      {order.customerName}
                    </Link>
                    <span
                      className={`font-mono font-semibold ${
                        order.profit >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {isMy ? "အမြတ်" : "Profit"}: {order.profit > 0 ? "+" : ""}
                      {formatMMK(order.profit)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      {canReturnMore && (
                        <button
                          type="button"
                          onClick={() => onReturn(order)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#171B2B] text-amber-300 border border-[#2C334D] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isMy ? "ပြန်သွင်း" : "Return"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onVoucher(order)}
                        className="px-3 py-1.5 rounded-xl bg-[#171B2B] text-rose-300 border border-[#2C334D] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{isMy ? "ဘောင်ချာ" : "Voucher"}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onVoid(order)}
                      className="p-2 rounded-xl bg-[#171B2B] text-rose-400 border border-[#2C334D]"
                      title={isMy ? "ပယ်ဖျက်မည်" : "Void"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
