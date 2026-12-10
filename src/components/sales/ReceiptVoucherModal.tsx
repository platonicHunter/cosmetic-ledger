"use client";

import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { formatMMK, getPaymentMethodMeta } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import type { SaleOrderRow } from "@/components/sales/SalesClient";
import { Download, Printer, Loader2 } from "lucide-react";

export type ShopReceiptInfo = {
  shopName: string;
  shopPhone: string | null;
  shopAddress: string | null;
  receiptFooter: string | null;
};

export default function ReceiptVoucherModal({
  order,
  shopInfo,
  onClose,
}: {
  order: SaleOrderRow | null;
  shopInfo: ShopReceiptInfo;
  onClose: () => void;
}) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [savingImage, setSavingImage] = useState(false);

  if (!order) return null;

  const currentOrder = order;
  const voucherCode = currentOrder.id.slice(-6).toUpperCase();
  const balanceDue = Math.max(
    0,
    currentOrder.totalAmount - currentOrder.paidAmount,
  );
  const payMeta = getPaymentMethodMeta(currentOrder.paymentMethod);

  async function handleDownloadPng() {
    if (!receiptRef.current) return;
    setSavingImage(true);
    try {
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });
      const link = document.createElement("a");
      link.download = `Voucher-${voucherCode}-${currentOrder.customerName.replace(
        /\s+/g,
        "_",
      )}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Voucher image saved (PNG)");
    } catch {
      toast.error("Could not export voucher image");
    } finally {
      setSavingImage(false);
    }
  }

  return (
    <BottomDrawer
      open={Boolean(currentOrder)}
      onClose={onClose}
      title={`Customer Voucher — #${voucherCode}`}
      subtitle="Save as PNG image to send via Messenger/Viber or print directly"
    >
      <div className="space-y-4">
        <div
          id="receipt-voucher-printable"
          ref={receiptRef}
          style={{ backgroundColor: "#ffffff", color: "#0f172a" }}
          className="rounded-2xl p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4 text-xs"
        >
          {/* Shop Header */}
          <div className="text-center border-b border-dashed border-slate-300 pb-3.5 space-y-1">
            <h3 className="text-base font-bold tracking-tight text-slate-900">
              {shopInfo.shopName}
            </h3>
            {shopInfo.shopPhone && (
              <p className="text-[11px] text-slate-600">
                Tel: {shopInfo.shopPhone}
              </p>
            )}
            {shopInfo.shopAddress && (
              <p className="text-[11px] text-slate-500">
                {shopInfo.shopAddress}
              </p>
            )}
          </div>

          {/* Invoice Meta */}
          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
            <div>
              <p className="text-slate-400">Voucher No.</p>
              <p className="font-mono font-bold text-slate-900">
                #{voucherCode}
              </p>
            </div>
            <div className="text-right">
              <p className="text-slate-400">Date</p>
              <p className="font-semibold text-slate-900">
                {formatDateShort(currentOrder.orderDate)}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Customer</p>
              <p className="font-bold text-slate-900">
                {currentOrder.customerName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-slate-400">Payment</p>
              <p className="font-semibold text-slate-900">
                {currentOrder.status}
                {currentOrder.paymentMethod ? ` (${payMeta.shortLabel})` : ""}
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div className="border-y border-dashed border-slate-300 py-3 space-y-2">
            <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-1">
              <span>Item Description</span>
              <span>Amount</span>
            </div>

            {currentOrder.items.map((it) => (
              <div
                key={it.id}
                className="flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {it.productName}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {it.quantity} {it.unit || "pcs"} × {formatMMK(it.unitPrice)}
                  </p>
                </div>
                <span className="font-mono font-semibold text-slate-900 shrink-0">
                  {formatMMK(it.total)}
                </span>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono">
                {formatMMK(currentOrder.subtotal)}
              </span>
            </div>

            {currentOrder.discount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Discount</span>
                <span className="font-mono">
                  -{formatMMK(currentOrder.discount)}
                </span>
              </div>
            )}

            {currentOrder.deliveryFee > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>Delivery Fee (ပို့ဆောင်ခ)</span>
                <span className="font-mono">
                  +{formatMMK(currentOrder.deliveryFee)}
                </span>
              </div>
            )}

            <div className="flex justify-between font-bold text-sm text-slate-900 pt-1.5 border-t border-slate-200">
              <span>Total Amount</span>
              <span className="font-mono">
                {formatMMK(currentOrder.totalAmount)}
              </span>
            </div>

            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Paid Amount</span>
              <span className="font-mono">
                {formatMMK(currentOrder.paidAmount)}
              </span>
            </div>

            {balanceDue > 0 && (
              <div className="flex justify-between text-amber-700 font-bold pt-1 border-t border-dashed border-amber-300">
                <span>Balance Due (ကျန်ငွေ)</span>
                <span className="font-mono">{formatMMK(balanceDue)}</span>
              </div>
            )}
          </div>

          {currentOrder.note && (
            <p className="text-[11px] text-slate-500 bg-slate-100 rounded-lg px-3 py-1.5">
              Note: {currentOrder.note}
            </p>
          )}

          {/* Footer */}
          <div className="text-center pt-3 border-t border-dashed border-slate-300 space-y-0.5">
            <p className="text-[11px] font-medium text-slate-700">
              {shopInfo.receiptFooter ||
                "ဝယ်ယူအားပေးမှုကို အထူးကျေးဇူးတင်ပါသည်။"}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={savingImage}
            onClick={handleDownloadPng}
            className="py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all"
          >
            {savingImage ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>Save Image (PNG)</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="py-3 px-4 rounded-2xl bg-[#0E111B] hover:bg-[#1E2438] text-slate-100 border border-[#2B324B] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all"
          >
            <Printer className="w-4 h-4 text-rose-400" />
            <span>Print Voucher</span>
          </button>
        </div>
      </div>
    </BottomDrawer>
  );
}
