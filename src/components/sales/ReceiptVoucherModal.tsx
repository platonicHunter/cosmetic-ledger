"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { formatMMK, getPaymentMethodMeta } from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import type { SaleOrderRow } from "@/components/sales/SalesClient";
import { Share2, Download, Printer, Copy, Check, Loader2 } from "lucide-react";

export type ShopReceiptInfo = {
  shopName: string;
  shopPhone: string | null;
  shopAddress: string | null;
  receiptFooter: string | null;
};

function dataUrlToPngFile(dataUrl: string, filename: string): File {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: "image/png" });
}

export default function ReceiptVoucherModal({
  order,
  shopInfo,
  onClose,
}: {
  order: SaleOrderRow | null;
  shopInfo: ShopReceiptInfo;
  onClose: () => void;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const receiptRef = useRef<HTMLDivElement>(null);
  const [savingImage, setSavingImage] = useState(false);
  const [sharingImage, setSharingImage] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  if (!order) return null;

  const currentOrder = order;
  const voucherCode = currentOrder.id.slice(-6).toUpperCase();
  const balanceDue = Math.max(
    0,
    currentOrder.totalAmount - currentOrder.paidAmount,
  );
  const payMeta = getPaymentMethodMeta(currentOrder.paymentMethod);
  const safeCustomerName = currentOrder.customerName.replace(/\s+/g, "_");
  const fileName = `Voucher-${voucherCode}-${safeCustomerName}.png`;

  function buildReceiptText(): string {
    const lines = [
      `${shopInfo.shopName} — Voucher #${voucherCode}`,
      `${isMy ? "ရက်စွဲ" : "Date"}: ${formatDateShort(currentOrder.orderDate)}`,
      `${isMy ? "ဝယ်သူ" : "Customer"}: ${currentOrder.customerName}`,
      `--------------------------------`,
      ...currentOrder.items
        .map((it) => {
          const netQty = Math.max(0, it.quantity - (it.returnedQty ?? 0));
          if (netQty === 0) return null;
          return `${it.productName} (${netQty} ${it.unit || "pcs"} × ${formatMMK(it.unitPrice)}) = ${formatMMK(it.total)}`;
        })
        .filter((line): line is string => Boolean(line)),
      `--------------------------------`,
      `${isMy ? "ပစ္စည်းတန်ဖိုး" : "Subtotal"}: ${formatMMK(currentOrder.subtotal)}`,
    ];

    if (currentOrder.discount > 0) {
      lines.push(
        `${isMy ? "လျှော့ဈေး" : "Discount"}: -${formatMMK(currentOrder.discount)}`,
      );
    }
    if (currentOrder.deliveryFee > 0) {
      lines.push(
        `${isMy ? "ပို့ဆောင်ခ" : "Delivery Fee"}: +${formatMMK(currentOrder.deliveryFee)}`,
      );
    }

    lines.push(
      `${isMy ? "စုစုပေါင်း" : "Total"}: ${formatMMK(currentOrder.totalAmount)}`,
      `${isMy ? "ပေးချေပြီး" : "Paid"} (${currentOrder.paymentMethod ? payMeta.shortLabel : currentOrder.status}): ${formatMMK(currentOrder.paidAmount)}`,
    );

    if (balanceDue > 0) {
      lines.push(
        `${isMy ? "ကျန်ငွေ" : "Balance Due"}: ${formatMMK(balanceDue)}`,
      );
    }

    if (currentOrder.note) {
      lines.push(`Note: ${currentOrder.note}`);
    }

    return lines.join("\n");
  }

  async function captureVoucherDataUrl(): Promise<string> {
    if (!receiptRef.current) throw new Error("Receipt element not ready");
    const { toPng } = await import("html-to-image");
    return toPng(receiptRef.current, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: "#ffffff",
    });
  }

  async function handleDownloadPng() {
    if (savingImage || sharingImage) return;
    setSavingImage(true);
    try {
      const dataUrl = await captureVoucherDataUrl();
      const link = document.createElement("a");
      link.download = fileName;
      link.href = dataUrl;
      link.click();
      toast.success(
        isMy ? "ဘောင်ချာပုံ (PNG) သိမ်းပြီးပါပြီ" : "Voucher image saved (PNG)",
      );
    } catch {
      toast.error(
        isMy ? "ဘောင်ချာပုံ ထုတ်ယူ၍မရပါ" : "Could not export voucher image",
      );
    } finally {
      setSavingImage(false);
    }
  }

  async function handleShareVoucher() {
    if (sharingImage || savingImage) return;
    setSharingImage(true);
    try {
      const dataUrl = await captureVoucherDataUrl();
      const file = dataUrlToPngFile(dataUrl, fileName);
      const shareText = buildReceiptText();

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `${shopInfo.shopName} — Voucher #${voucherCode}`,
          text: shareText,
        });
        return;
      }

      // Desktop / Unsupported browser fallback: Save PNG + Copy Text
      const link = document.createElement("a");
      link.download = fileName;
      link.href = dataUrl;
      link.click();

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      }

      toast.info(
        isMy
          ? "ဤ Browser တွင် တိုက်ရိုက် Share မရသေးပါ — PNG ပုံ Save ပြီး စာသား Copy ကူးပေးလိုက်ပါပြီ"
          : "Direct file share unsupported here — saved PNG & copied receipt text",
      );
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      toast.error(
        isMy ? "ဘောင်ချာ Share လုပ်၍မရပါ" : "Could not share voucher",
      );
    } finally {
      setSharingImage(false);
    }
  }

  async function handleCopyText() {
    try {
      await navigator.clipboard.writeText(buildReceiptText());
      setCopiedText(true);
      toast.success(
        isMy ? "ဘောင်ချာစာသား Copy ကူးပြီးပါပြီ" : "Receipt text copied",
      );
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      toast.error(isMy ? "Copy ကူး၍မရပါ" : "Failed to copy receipt text");
    }
  }

  return (
    <BottomDrawer
      open={Boolean(currentOrder)}
      onClose={onClose}
      title={
        isMy
          ? `ဝယ်သူဘောင်ချာ — #${voucherCode}`
          : `Customer Voucher — #${voucherCode}`
      }
      subtitle={
        isMy
          ? "Viber / Messenger သို့ တိုက်ရိုက် Share လုပ်ရန် သို့မဟုတ် ပုံသိမ်း/Print ထုတ်ရန်"
          : "Share directly to Viber/Messenger, save PNG image, or print"
      }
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

            {currentOrder.items.map((it) => {
              const netQty = Math.max(0, it.quantity - (it.returnedQty ?? 0));
              if (netQty === 0) return null;
              return (
                <div
                  key={it.id}
                  className="flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {it.productName}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {netQty} {it.unit || "pcs"} × {formatMMK(it.unitPrice)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900 shrink-0">
                    {formatMMK(it.total)}
                  </span>
                </div>
              );
            })}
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
        <div className="space-y-2.5">
          {/* Primary Direct Share Button */}
          <button
            type="button"
            disabled={sharingImage || savingImage}
            onClick={handleShareVoucher}
            className="w-full py-3 px-4 rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg shadow-rose-950/50 transition-all active:scale-[0.98]"
          >
            {sharingImage ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            <span>
              {isMy
                ? "ဘောင်ချာ Share မည် (Viber / Messenger)"
                : "Share Voucher (Viber / Messenger)"}
            </span>
          </button>

          {/* Secondary Actions: Save PNG, Copy Text, Print */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={savingImage || sharingImage}
              onClick={handleDownloadPng}
              className="py-2.5 px-3 rounded-2xl bg-[#0E111B] hover:bg-[#1E2438] disabled:opacity-60 text-slate-100 border border-[#2B324B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
            >
              {savingImage ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
              ) : (
                <Download className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span>{isMy ? "ပုံသိမ်း" : "Save PNG"}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="py-2.5 px-3 rounded-2xl bg-[#0E111B] hover:bg-[#1E2438] text-slate-100 border border-[#2B324B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
            >
              {copiedText ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-sky-400" />
              )}
              <span>
                {copiedText
                  ? isMy
                    ? "ကူးပြီး"
                    : "Copied"
                  : isMy
                    ? "စာသားကူး"
                    : "Copy Text"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="py-2.5 px-3 rounded-2xl bg-[#0E111B] hover:bg-[#1E2438] text-slate-100 border border-[#2B324B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>
    </BottomDrawer>
  );
}