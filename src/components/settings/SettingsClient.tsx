"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  updateShopProfileAction,
  changeOwnPasswordAction,
  updateAccountingLockAction,
} from "@/actions/settings.actions";
import { exportAccountingExcelAction } from "@/actions/export.actions";
import { useLanguage } from "@/lib/i18n";
import { SubmitButton } from "@/components/ui/SubmitButton";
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
  const { lang } = useLanguage();
  const isMy = lang === "my";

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
    if (isPending) return;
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
        toast.success(
          isMy
            ? "ဆိုင်နှင့် ဘောင်ချာအချက်အလက်များ သိမ်းဆည်းပြီးပါပြီ"
            : "Shop & voucher profile updated",
        );
      }
    });
  }

  async function handleExportExcel() {
    if (exporting) return;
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

      toast.success(
        isMy
          ? `${res.filename} ကို ဒေါင်းလုဒ်ဆွဲပြီးပါပြီ`
          : `Exported ${res.filename}`,
      );
    } catch {
      toast.error(
        isMy
          ? "Excel ဖိုင် ထုတ်ယူရာတွင် အမှားဖြစ်ပွားပါသည်"
          : "Failed to generate Excel report",
      );
    } finally {
      setExporting(false);
    }
  }

  function handleLockLastMonth() {
    if (isPending) return;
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
        toast.success(
          isMy
            ? `${lastDayPrevMonth} ရက်နေ့အထိ စာရင်းပိတ်သိမ်းပြီးပါပြီ`
            : `Locked closed month up to ${lastDayPrevMonth}`,
        );
      }
    });
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    if (newPassword !== confirmNewPassword) {
      toast.error(
        isMy
          ? "စကားဝှက်အသစ် နှစ်ခု တူညီမှုမရှိပါ"
          : "New passwords do not match",
      );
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
        toast.success(
          isMy
            ? "စကားဝှက် ပြောင်းလဲပြီးပါပြီ"
            : "Password changed successfully",
        );
      }
    });
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          {isMy ? "ဆိုင်နှင့် ဘောင်ချာ ဆက်တင်များ" : "Shop & Voucher Settings"}
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          {isMy
            ? "စာရင်းချုပ်၊ အရောင်း၊ ပြန်သွင်း၊ ကုန်ပစ္စည်း၊ Stock၊ အကြွေး၊ ငွေစာရင်း၊ နေ့ချုပ်နှင့် ပယ်ဖျက်ဘောင်ချာ ၉ မျက်နှာပါ Excel ဖိုင် ထုတ်ယူပါ"
                  : "Download 9-sheet accounting workbook (Summary, Sales, Sales Returns, Inventory, Stock, Due Ledger, Cashbook, Daily Closings, Voided Vouchers)"}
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
                {isMy
                  ? "လချုပ်စာရင်းနှင့် Excel Backup (.xlsx)"
                  : "Monthly Closing & Excel Backup (.xlsx)"}
              </h2>
              <p className="text-xs text-slate-400">
                {isMy
                  ? "စာရင်းချုပ်၊ အရောင်း၊ ကုန်ပစ္စည်း၊ Stock၊ အကြွေးနှင့် ငွေစာရင်း ၆ မျက်နှာပါ Excel ဖိုင် ထုတ်ယူပါ"
                  : "Download 6-sheet accounting workbook (Summary, Sales, Inventory, Stock, Due Ledger, Cashbook)"}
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
                {isMy ? "လအလိုက် စာရင်းချုပ်" : "Monthly Closing"}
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
                {isMy ? "စာရင်းအားလုံး Backup" : "All-Time Backup"}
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
              {exporting
                ? isMy
                  ? "Excel ဖိုင် ထုတ်ယူနေပါသည်..."
                  : "Generating Excel..."
                : isMy
                  ? "Excel ဖိုင် ဒေါင်းလုဒ်ဆွဲမည်"
                  : "Download Excel (.xlsx)"}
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
                {isMy
                  ? "လချုပ်စာရင်း ပိတ်သိမ်းခြင်း"
                  : "Month-End Period Lock"}
              </h2>
              <p className="text-xs text-slate-400">
                {isMy
                  ? "ပိတ်သိမ်းထားသည့် ရက်စွဲနှင့် ၎င်းမတိုင်မီ စာရင်းများကို ပြင်ဆင်/ဖျက်ခြင်း မပြုနိုင်အောင် ကာကွယ်ပါ"
                  : "Prevent adding, editing, or voiding records on or before the locked date"}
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
            {lockDate
              ? isMy
                ? `${lockDate} အထိ ပိတ်ထားသည်`
                : `Locked ≤ ${lockDate}`
              : isMy
                ? "ရက်စွဲအားလုံး ဖွင့်ထားသည်"
                : "All Periods Open"}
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
                    toast.success(
                      isMy
                        ? `${lockDateInput} ရက်နေ့အထိ စာရင်းပိတ်သိမ်းပြီးပါပြီ`
                        : `Books locked up to ${lockDateInput}`,
                    );
                  }
                })
              }
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold rounded-2xl inline-flex items-center gap-1.5 transition-all"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isMy ? "ရွေးထားသည့်ရက်အထိ ပိတ်မည်" : "Lock Up To Date"}</span>
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={handleLockLastMonth}
              className="px-3.5 py-2 bg-[#0E111B] hover:bg-[#232940] text-amber-300 border border-amber-500/35 text-xs font-semibold rounded-2xl transition-all"
            >
              {isMy ? "ပြီးခဲ့သည့်လ ပိတ်မည်" : "Lock Last Month"}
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
                    toast.success(
                      isMy
                        ? "စာရင်းပိတ်သိမ်းမှု အားလုံး ပြန်ဖွင့်ပြီးပါပြီ"
                        : "All accounting periods unlocked",
                    );
                  }
                })
              }
              className="px-3.5 py-2 bg-[#0E111B] hover:bg-[#232940] text-slate-300 border border-[#2C334D] text-xs font-semibold rounded-2xl inline-flex items-center gap-1.5 self-start sm:self-auto transition-all"
            >
              <Unlock className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isMy ? "အားလုံး ပြန်ဖွင့်မည်" : "Unlock All"}</span>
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
                {isMy
                  ? "ဆိုင်နှင့် ဘောင်ချာ အချက်အလက်များ"
                  : "Shop & Receipt Details"}
              </h2>
              <p className="text-xs text-slate-400">
                {isMy
                  ? "ဝယ်သူဘောင်ချာတိုင်း၏ အပေါ်နှင့် အောက်ခြေတွင် ဖော်ပြပေးမည့် အချက်အလက်များ"
                  : "Appears at the top and bottom of every customer voucher"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ဆိုင် / လုပ်ငန်း အမည်" : "Shop / Business Name"}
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
                {isMy ? "ဆိုင် ဖုန်းနံပါတ် / Viber" : "Shop Phone / Viber"}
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
              {isMy ? "ဆိုင် လိပ်စာ" : "Shop Address"}
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-rose-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={shopAddress}
                onChange={(e) => setShopAddress(e.target.value)}
                placeholder={
                  isMy
                    ? "ဥပမာ - အမှတ် ၁၂၊ ပြည်လမ်း၊ ရန်ကုန်"
                    : "e.g. No. 12, Pyay Road, Yangon"
                }
                className="w-full pl-10 pr-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ဘောင်ချာ အောက်ခြေစာသား" : "Voucher Footer Message"}
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 text-rose-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                placeholder={
                  isMy
                    ? "ဝယ်ယူအားပေးမှုကို ကျေးဇူးတင်ပါသည်!"
                    : "Thank you for shopping with us!"
                }
                className="w-full pl-10 pr-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <SubmitButton
            fullWidth={false}
            loading={isPending}
            loadingText={
              isMy ? "ဆက်တင်များ သိမ်းနေပါသည်..." : "Saving settings..."
            }
            className="py-2.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isMy ? "ဆိုင်ဆက်တင် သိမ်းမည်" : "Save Shop Settings"}</span>
          </SubmitButton>
        </form>

        {/* Live Mini Voucher Preview */}
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3">
          <p className="text-xs font-semibold text-slate-400">
            {isMy ? "ဘောင်ချာ နမူနာပုံစံ" : "Live Voucher Preview"}
          </p>
          <div className="rounded-2xl bg-white text-slate-900 p-4 shadow-lg space-y-2.5 text-xs">
            <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
              <p className="font-bold text-sm text-slate-900">
                {name || (isMy ? "ဆိုင်အမည်" : "Shop Name")}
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
                <span>
                  {isMy ? "နမူနာပစ္စည်း ×1 pcs" : "Sample Item ×1 pcs"}
                </span>
                <span className="font-mono font-semibold">15,000 Ks</span>
              </div>
            </div>

            <div className="flex justify-between font-bold text-sm">
              <span>{isMy ? "စုစုပေါင်း" : "Total"}</span>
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
                {isMy ? "စကားဝှက် ပြောင်းလဲရန်" : "Change Account Password"}
              </h2>
              <p className="text-xs text-slate-400">
                {isMy ? "လက်ရှိအကောင့်: " : "Signed in as "}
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
            <span>
              {showPw
                ? isMy
                  ? "ဖျောက်မည်"
                  : "Hide"
                : isMy
                  ? "ပြမည်"
                  : "Show"}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "လက်ရှိ စကားဝှက်" : "Current Password"}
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
              {isMy ? "စကားဝှက် အသစ်" : "New Password"}
            </label>
            <input
              type={showPw ? "text" : "password"}
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={isMy ? "အနည်းဆုံး ၄ လုံး" : "Min 4 chars"}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "စကားဝှက် အသစ် ထပ်ရိုက်ပါ" : "Confirm New Password"}
            </label>
            <input
              type={showPw ? "text" : "password"}
              required
              minLength={4}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder={isMy ? "ထပ်မံရိုက်ထည့်ပါ" : "Re-enter password"}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        <SubmitButton
          variant="secondary"
          fullWidth={false}
          loading={isPending}
          loadingText={
            isMy ? "စကားဝှက် ပြောင်းနေပါသည်..." : "Updating password..."
          }
          className="py-2.5"
        >
          {isMy ? "စကားဝှက် ပြောင်းလဲမည်" : "Update Password"}
        </SubmitButton>
      </form>
    </div>
  );
}