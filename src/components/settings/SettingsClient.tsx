"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  updateShopProfileAction,
  changeOwnPasswordAction,
  updateAccountingLockAction,
} from "@/actions/settings.actions";
import { exportAccountingExcelAction } from "@/actions/export.actions";
import {
  Store,
  Phone,
  MapPin,
  FileText,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  FileSpreadsheet,
  Download,
  Lock,
  Unlock,
} from "lucide-react";

type ProfileData = {
  name: string;
  username: string;
  shopPhone: string;
  shopAddress: string;
  receiptFooter: string;
};

export default function SettingsClient({
  initialProfile,
  accountingLockDate,
  todayISO,
}: {
  initialProfile: ProfileData;
  accountingLockDate: string | null;
  todayISO: string;
}) {
  const [name, setName] = useState(initialProfile.name);
  const [shopPhone, setShopPhone] = useState(initialProfile.shopPhone);
  const [shopAddress, setShopAddress] = useState(initialProfile.shopAddress);
  const [receiptFooter, setReceiptFooter] = useState(
    initialProfile.receiptFooter,
  );

  // Excel Export State
  const [exportMode, setExportMode] = useState<"MONTH" | "ALL">("MONTH");
  const [exportMonth, setExportMonth] = useState(todayISO.slice(0, 7));
  const [exporting, setExporting] = useState(false);

  // Month-End Period Lock State
  const [lockDate, setLockDate] = useState<string | null>(accountingLockDate);
  const [lockDateInput, setLockDateInput] = useState<string>(
    accountingLockDate ?? "",
  );

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  const [isPending, startTransition] = useTransition();

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateShopProfileAction({
        name,
        shopPhone,
        shopAddress,
        receiptFooter,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Shop & voucher profile updated");
      }
    });
  }

  async function handleExportExcel() {
    setExporting(true);
    try {
      const res = await exportAccountingExcelAction({
        mode: exportMode,
        month: exportMonth,
      });

      const byteChars = atob(res.base64);
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = res.filename;
      link.click();
      URL.revokeObjectURL(url);

      toast.success(`Exported ${res.filename}`);
    } catch {
      toast.error("Failed to generate Excel report");
    } finally {
      setExporting(false);
    }
  }

  function handleLockLastMonth() {
    const [y, m] = todayISO.split("-").map(Number);
    const lastDayPrevMonth = new Date(Date.UTC(y, m - 1, 0))
      .toISOString()
      .slice(0, 10);
    setLockDateInput(lastDayPrevMonth);

    startTransition(async () => {
      const res = await updateAccountingLockAction(lastDayPrevMonth);
      if (res?.error) {
        toast.error(res.error);
      } else {
        setLockDate(lastDayPrevMonth);
        toast.success(`Locked closed month up to ${lastDayPrevMonth}`);
      }
    });
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      toast.error("New passwords do not match");
      return;
    }
    startTransition(async () => {
      const res = await changeOwnPasswordAction({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
        toast.success("Password changed successfully");
      }
    });
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Shop &amp; Voucher Settings
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Download monthly closing Excel reports, lock closed periods, and
          customize receipts
        </p>
      </div>

      {/* Monthly Closing & Excel Export Card */}
      <div className="bg-[#171B2B] border border-emerald-500/35 rounded-3xl p-5 sm:p-6 space-y-4 animate-fade-up delay-75">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#252B42]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-white">
                Monthly Closing &amp; Excel Backup (.xlsx)
              </h2>
              <p className="text-xs text-slate-400">
                Download 6-sheet accounting workbook (Summary, Sales, Inventory,
                Stock, Due Ledger, Cashbook)
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex p-1 rounded-2xl bg-[#0E111B] border border-[#2B324B]">
              <button
                type="button"
                onClick={() => setExportMode("MONTH")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  exportMode === "MONTH"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/45"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Monthly Closing (လချုပ်)
              </button>
              <button
                type="button"
                onClick={() => setExportMode("ALL")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  exportMode === "ALL"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/45"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                All-Time Backup (စာရင်းအားလုံး)
              </button>
            </div>

            {exportMode === "MONTH" && (
              <input
                type="month"
                value={exportMonth}
                onChange={(e) => setExportMonth(e.target.value)}
                className="px-3.5 py-2 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            )}
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportExcel}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold rounded-2xl inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 transition-all"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>
              {exporting ? "Generating Excel..." : "Download Excel (.xlsx)"}
            </span>
          </button>
        </div>
      </div>

      {/* Month-End Period Lock Card */}
      <div className="bg-[#171B2B] border border-amber-500/35 rounded-3xl p-5 sm:p-6 space-y-4 animate-fade-up delay-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#252B42]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-white">
                Month-End Period Lock (လချုပ်စာရင်း ပိတ်သိမ်းခြင်း)
              </h2>
              <p className="text-xs text-slate-400">
                Prevent adding, editing, or voiding records on or before the
                locked date
              </p>
            </div>
          </div>

          <span
            className={`text-xs font-mono font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${
              lockDate
                ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
            }`}
          >
            {lockDate ? `Locked ≤ ${lockDate}` : "All Periods Open"}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={lockDateInput}
              onChange={(e) => setLockDateInput(e.target.value)}
              className="px-3.5 py-2 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-amber-500"
            />

            <button
              type="button"
              disabled={isPending || !lockDateInput}
              onClick={() =>
                startTransition(async () => {
                  const res = await updateAccountingLockAction(lockDateInput);
                  if (res?.error) {
                    toast.error(res.error);
                  } else {
                    setLockDate(lockDateInput);
                    toast.success(`Books locked up to ${lockDateInput}`);
                  }
                })
              }
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold rounded-2xl inline-flex items-center gap-1.5 transition-all"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Up To Date</span>
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={handleLockLastMonth}
              className="px-3.5 py-2 bg-[#0E111B] hover:bg-[#232940] text-amber-300 border border-amber-500/35 text-xs font-semibold rounded-2xl transition-all"
            >
              Lock Last Month
            </button>
          </div>

          {lockDate && (
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  const res = await updateAccountingLockAction(null);
                  if (res?.error) {
                    toast.error(res.error);
                  } else {
                    setLockDate(null);
                    setLockDateInput("");
                    toast.success("All accounting periods unlocked");
                  }
                })
              }
              className="px-3.5 py-2 bg-[#0E111B] hover:bg-[#232940] text-slate-300 border border-[#2C334D] text-xs font-semibold rounded-2xl inline-flex items-center gap-1.5 self-start sm:self-auto transition-all"
            >
              <Unlock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Unlock All</span>
            </button>
          )}
        </div>
      </div>

      {/* Shop Profile & Live Voucher Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-up delay-150">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-2 bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-[#252B42]">
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-base text-white">
                Shop &amp; Receipt Details
              </h2>
              <p className="text-xs text-slate-400">
                Appears at the top and bottom of every customer voucher
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Shop / Business Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rose Glow Store"
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Shop Phone / Viber
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-rose-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value)}
                  placeholder="09-..."
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Shop Address
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-rose-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={shopAddress}
                onChange={(e) => setShopAddress(e.target.value)}
                placeholder="e.g. No. 12, Pyay Road, Yangon"
                className="w-full pl-10 pr-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Voucher Footer Message
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 text-rose-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                placeholder="Thank you for shopping with us!"
                className="w-full pl-10 pr-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white text-sm font-semibold rounded-2xl inline-flex items-center gap-2 transition-all"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>Save Shop Settings</span>
          </button>
        </form>

        {/* Live Mini Voucher Preview */}
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3">
          <p className="text-xs font-semibold text-slate-400">
            Live Voucher Preview
          </p>
          <div className="rounded-2xl bg-white text-slate-900 p-4 shadow-lg space-y-2.5 text-xs">
            <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
              <p className="font-bold text-sm text-slate-900">
                {name || "Shop Name"}
              </p>
              {shopPhone && (
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Tel: {shopPhone}
                </p>
              )}
              {shopAddress && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {shopAddress}
                </p>
              )}
            </div>

            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Voucher #SAMPLE</span>
              <span suppressHydrationWarning>
                {new Date().toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  timeZone: "Asia/Yangon",
                })}
              </span>
            </div>

            <div className="border-y border-dashed border-slate-300 py-2 space-y-1">
              <div className="flex justify-between">
                <span>Sample Item ×1 pcs</span>
                <span className="font-mono font-semibold">15,000 Ks</span>
              </div>
            </div>

            <div className="flex justify-between font-bold text-sm">
              <span>Total</span>
              <span className="font-mono">15,000 Ks</span>
            </div>

            {receiptFooter && (
              <p className="text-center text-[11px] text-slate-500 pt-2 border-t border-dashed border-slate-300">
                {receiptFooter}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Change Own Password Card */}
      <form
        onSubmit={handleChangePassword}
        className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 sm:p-6 space-y-4 animate-fade-up delay-225"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#252B42]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-300">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-base text-white">
                Change Account Password
              </h2>
              <p className="text-xs text-slate-400">
                Signed in as{" "}
                <span className="font-mono text-slate-200">
                  @{initialProfile.username}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            className="text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F121D] border border-[#2B324B]"
          >
            {showPw ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span>{showPw ? "Hide" : "Show"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Current Password
            </label>
            <input
              type={showPw ? "text" : "password"}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              New Password
            </label>
            <input
              type={showPw ? "text" : "password"}
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 4 chars"
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Confirm New Password
            </label>
            <input
              type={showPw ? "text" : "password"}
              required
              minLength={4}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="px-5 py-2.5 bg-[#0F121D] hover:bg-[#232940] text-slate-100 border border-[#2C334D] text-sm font-semibold rounded-2xl transition-all"
        >
          Update Password
        </button>
      </form>
    </div>
  );
}
