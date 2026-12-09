"use client";

import { useState } from "react";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { formatMMK, getPaymentMethodMeta } from "@/lib/constants";
import { formatDateTime } from "@/lib/date";
import { Printer, Copy, CheckCircle2, Sparkles } from "lucide-react";

export type VoucherItemLine = {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

export type VoucherData = {
  id: string;
  voucherNo?: string;
  date: Date | string;
  customerName: string;
  customerPhone?: string | null;
  paymentMethod: string;
  totalAmount: number;
  paidAmount: number;
  discount?: number;
  note?: string | null;
  items: VoucherItemLine[];
};

type Props = {
  voucher: VoucherData | null;
  onClose: () => void;
};

export default function VoucherCard({ voucher, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  if (!voucher) return null;

  const balanceDue = Math.max(0, voucher.totalAmount - voucher.paidAmount);
  const paymentMeta = getPaymentMethodMeta(voucher.paymentMethod);
  const displayNo =
    voucher.voucherNo || `#${voucher.id.slice(-6).toUpperCase()}`;

  function handleCopyText() {
    if (!voucher) return;
    const lines = [
      `COSMETICS LEDGER — RECEIPT (${displayNo})`,
      `Date: ${formatDateTime(voucher.date)}`,
      `Customer: ${voucher.customerName}`,
      `--------------------------------`,
      ...voucher.items.map(
        (item) =>
          `${item.productName} x${item.quantity} = ${formatMMK(item.subtotal)}`,
      ),
      `--------------------------------`,
      ...(voucher.discount && voucher.discount > 0
        ? [`Discount: -${formatMMK(voucher.discount)}`]
        : []),
      `Total: ${formatMMK(voucher.totalAmount)}`,
      `Paid (${paymentMeta.shortLabel}): ${formatMMK(voucher.paidAmount)}`,
      ...(balanceDue > 0
        ? [`Balance Due: ${formatMMK(balanceDue)}`]
        : [`Status: PAID`]),
    ];

    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <BottomDrawer
      open={Boolean(voucher)}
      onClose={onClose}
      title={`Sales Voucher ${displayNo}`}
      subtitle={formatDateTime(voucher.date)}
    >
      <div className="space-y-4">
        {/* Printable Receipt Card */}
        <div
          id="printable-voucher"
          className="rounded-2xl bg-[#0E111B] border border-[#2B324B] p-4 sm:p-5 space-y-4"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-[#252B42] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-indigo-700 text-white">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-white">
                  Cosmetics Ledger
                </h4>
                <p className="font-mono text-xs text-slate-400">{displayNo}</p>
              </div>
            </div>
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                balanceDue > 0
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                  : "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
              }`}
            >
              {balanceDue > 0 ? "Credit / Partial" : "Paid in Full"}
            </span>
          </div>

          {/* Customer & Payment Meta */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-slate-500">Customer</p>
              <p className="font-semibold text-slate-100 mt-0.5">
                {voucher.customerName}
              </p>
              {voucher.customerPhone && (
                <p className="font-mono text-slate-400 mt-0.5">
                  {voucher.customerPhone}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-slate-500">Payment Method</p>
              <span
                className={`inline-block mt-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border ${paymentMeta.badgeClass}`}
              >
                {paymentMeta.label}
              </span>
            </div>
          </div>

          {/* Itemized Lines */}
          <div className="border-t border-b border-[#252B42] py-3 space-y-2.5">
            {voucher.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-100 truncate">
                    {item.productName}
                  </p>
                  <p className="font-mono text-xs text-slate-400">
                    {item.quantity} × {formatMMK(item.unitPrice)}
                  </p>
                </div>
                <p className="font-mono font-semibold text-slate-100 shrink-0">
                  {formatMMK(item.subtotal)}
                </p>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="space-y-1.5 text-sm">
            {voucher.discount && voucher.discount > 0 ? (
              <div className="flex justify-between text-xs text-slate-400">
                <span>Discount</span>
                <span className="font-mono text-rose-300">
                  -{formatMMK(voucher.discount)}
                </span>
              </div>
            ) : null}

            <div className="flex justify-between font-bold text-base text-white">
              <span>Grand Total</span>
              <span className="font-mono">
                {formatMMK(voucher.totalAmount)}
              </span>
            </div>

            <div className="flex justify-between text-xs text-emerald-300">
              <span>Paid Amount</span>
              <span className="font-mono">{formatMMK(voucher.paidAmount)}</span>
            </div>

            {balanceDue > 0 && (
              <div className="flex justify-between text-xs font-semibold text-amber-300 pt-1 border-t border-[#252B42]">
                <span>Remaining Balance</span>
                <span className="font-mono">{formatMMK(balanceDue)}</span>
              </div>
            )}
          </div>

          {voucher.note && (
            <p className="text-xs text-slate-400 bg-[#171B2B] border border-[#262C42] rounded-xl px-3 py-2">
              Note: {voucher.note}
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleCopyText}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold bg-[#0E111B] hover:bg-[#22283E] text-slate-100 border border-[#2C334D] hover:border-slate-400 transition-all"
          >
            {copied ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-400" />
                <span>Copy Receipt</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>Print Voucher</span>
          </button>
        </div>
      </div>
    </BottomDrawer>
  );
}
