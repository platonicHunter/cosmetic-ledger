"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createCustomerAction,
  createCustomerPaymentAction,
  toggleArchiveCustomerAction,
} from "@/actions/customer.actions";
import { useLanguage } from "@/lib/i18n";
import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import PaginationBar from "@/components/shared/PaginationBar";
import ViewModeToggle, {
  usePersistedViewMode,
} from "@/components/shared/ViewModeToggle";
import CustomersListView from "./CustomersListView";
import type { CustomerSummary } from "./types";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import { Users, Plus, Search, Wallet, CheckCircle2 } from "lucide-react";

export type { CustomerSummary } from "./types";

export default function CustomersClient({
  customers,
  todayISO,
}: {
  customers: CustomerSummary[];
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [viewMode, setViewMode] = usePersistedViewMode(
    "ledger_view_customers",
    "table",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"ALL" | "DUE" | "ARCHIVED">("ALL");
  const [isPending, startTransition] = useTransition();

  // Add Customer Drawer
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [note, setNote] = useState("");

  // Receive Payment Drawer
  const [payTarget, setPayTarget] = useState<CustomerSummary | null>(null);
  const [payDate, setPayDate] = useState(todayISO);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethodValue>("CASH");
  const [payNote, setPayNote] = useState("");

  const activeCustomers = customers.filter((c) => !c.isArchived);
  const totalReceivable = activeCustomers.reduce(
    (sum, c) => sum + Math.max(0, c.balanceDue),
    0,
  );
  const totalCollected = activeCustomers.reduce(
    (sum, c) => sum + c.totalPaid,
    0,
  );

  const visible = customers.filter((c) => {
    if (filter === "ALL" && c.isArchived) return false;
    if (filter === "DUE" && (c.isArchived || c.balanceDue <= 0)) return false;
    if (filter === "ARCHIVED" && !c.isArchived) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = visible.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      const res = await createCustomerAction({
        name,
        phone,
        openingBalance: Number(openingBalance || 0),
        note,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          isMy
            ? "ဝယ်သူစာရင်း ထည့်သွင်းပြီးပါပြီ"
            : "Customer added successfully",
        );
        setAddOpen(false);
        setName("");
        setPhone("");
        setOpeningBalance("0");
        setNote("");
      }
    });
  }

  function handleReceivePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget || isPending) return;
    startTransition(async () => {
      const res = await createCustomerPaymentAction({
        customerId: payTarget.id,
        date: payDate,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        note: payNote,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          isMy
            ? `${payTarget.name} ထံမှ ငွေလက်ခံစာရင်း သိမ်းပြီးပါပြီ`
            : `Payment received from ${payTarget.name}`,
        );
        setPayTarget(null);
        setPayAmount("");
        setPayNote("");
      }
    });
  }

  function handleArchiveToggle(c: CustomerSummary) {
    startTransition(async () => {
      const res = await toggleArchiveCustomerAction(c.id);
      if (res?.error) toast.error(res.error);
      else
        toast.success(
          isMy
            ? c.isArchived
              ? "ပြန်လည်ဖွင့်လှစ်ပြီးပါပြီ"
              : "ပိတ်သိမ်းပြီးပါပြီ"
            : c.isArchived
              ? "Customer restored"
              : "Customer archived",
        );
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {isMy ? "ဝယ်သူနှင့် အကြွေးစာရင်း" : "Customers & Credit Ledger"}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {isMy
              ? "အကြွေးဝယ်ယူမှုများ၊ ပြန်လည်ပေးချေငွေနှင့် လက်ကျန်စာရင်းများ စီမံပါ"
              : "Track credit purchases, payments received, and outstanding balances"}
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setAddOpen(true)}
          className="rounded-2xl bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 shadow-lg shadow-rose-950/50 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          {isMy ? "ဝယ်သူအသစ် ထည့်မည်" : "New Customer"}
        </Button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-3 gap-3.5 animate-fade-up delay-75">
        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#282F47] text-slate-300 hidden sm:block">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">
                {isMy ? "ဝယ်သူစုစုပေါင်း" : "Active Customers"}
              </p>
              <p className="text-lg sm:text-xl font-bold text-white mt-0.5">
                {activeCustomers.length}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#171B2B] border-amber-500/40 rounded-2xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 hidden sm:block">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-400">
                {isMy ? "ရရန်ကျန်ငွေ စုစုပေါင်း" : "Total Receivable"}
              </p>
              <p className="font-mono text-base sm:text-xl font-bold text-amber-300 mt-0.5 truncate">
                {formatMMK(totalReceivable)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#171B2B] border-emerald-500/35 rounded-2xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 hidden sm:block">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-400">
                {isMy ? "ရရှိပြီးငွေ စုစုပေါင်း" : "Total Collected"}
              </p>
              <p className="font-mono text-base sm:text-xl font-bold text-emerald-300 mt-0.5 truncate">
                {formatMMK(totalCollected)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter, Search & View Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 animate-fade-up delay-150">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "ALL", label: isMy ? "အသုံးပြုဆဲ" : "Active" },
              {
                id: "DUE",
                label: isMy ? "အကြွေးကျန်ရှိသူ" : "Has Balance Due",
              },
              { id: "ARCHIVED", label: isMy ? "သိမ်းဆည်းထား" : "Archived" },
            ] as const
          ).map((f) => (
            <Button
              key={f.id}
              type="button"
              size="sm"
              variant={filter === f.id ? "default" : "outline"}
              onClick={() => {
                setFilter(f.id);
                setPage(1);
              }}
              className={`rounded-xl text-xs ${
                filter === f.id
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/45 hover:bg-rose-500/30"
                  : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:bg-[#1E2438] hover:text-slate-100"
              }`}
            >
              {f.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full lg:w-auto lg:min-w-80 lg:max-w-md justify-end">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={
                isMy
                  ? "အမည် သို့မဟုတ် ဖုန်းနံပါတ် ရှာပါ..."
                  : "Search name or phone..."
              }
              className="pl-9 h-9 rounded-xl bg-[#171B2B] border-[#2C334D] text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <ViewModeToggle mode={viewMode} onChange={setViewMode} isMy={isMy} />
        </div>
      </div>

      {/* Customer List + Pagination */}
      <div className="space-y-3 animate-fade-up delay-225">
        <CustomersListView
          customers={paginated}
          viewMode={viewMode}
          isPending={isPending}
          onReceivePayment={(c) => {
            setPayTarget(c);
            setPayDate(todayISO);
            setPayAmount(c.balanceDue > 0 ? String(c.balanceDue) : "");
            setPayMethod("CASH");
            setPayNote("");
          }}
          onArchiveToggle={handleArchiveToggle}
        />

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={visible.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          isMy={isMy}
        />
      </div>

      {/* Add Customer Drawer */}
      <BottomDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={isMy ? "ဝယ်သူအသစ် ထည့်သွင်းရန်" : "Add New Customer"}
        subtitle={
          isMy
            ? "အရောင်းနှင့် အကြွေးစာရင်း မှတ်သားရန် ဝယ်သူအချက်အလက် ထည့်သွင်းပါ"
            : "Save customer contact details for sales and credit tracking"
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ဝယ်သူ / ကိုယ်စားလှယ် အမည်" : "Customer / Reseller Name"}
            </label>
            <Input
              required
              placeholder={isMy ? "ဥပမာ - မစုမြတ်" : "e.g. Ma Su Myat"}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy
                ? "ဖုန်းနံပါတ် (ထည့်လိုကထည့်ပါ)"
                : "Phone Number (Optional)"}
            </label>
            <Input
              placeholder="09..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "မှတ်ချက် (ထည့်လိုကထည့်ပါ)" : "Note (Optional)"}
            </label>
            <Input
              placeholder={
                isMy
                  ? "လိပ်စာ၊ Viber သို့မဟုတ် မှတ်ချက်..."
                  : "Address, Viber, delivery preference"
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
            />
          </div>

          <SubmitButton
            loading={isPending}
            loadingText={
              isMy ? "ဝယ်သူစာရင်း သိမ်းနေပါသည်..." : "Saving customer..."
            }
          >
            {isMy ? "ဝယ်သူစာရင်း သိမ်းမည်" : "Save Customer"}
          </SubmitButton>
        </form>
      </BottomDrawer>

      {/* Receive Payment Drawer */}
      <BottomDrawer
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={
          payTarget
            ? isMy
              ? `ငွေလက်ခံရန် — ${payTarget.name}`
              : `Receive Payment — ${payTarget.name}`
            : ""
        }
        subtitle={
          payTarget
            ? isMy
              ? `လက်ရှိ အကြွေးကျန်ငွေ: ${formatMMK(payTarget.balanceDue)}`
              : `Current balance due: ${formatMMK(payTarget.balanceDue)}`
            : ""
        }
      >
        <form onSubmit={handleReceivePayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "ငွေလက်ခံရက်စွဲ" : "Payment Date"}
              </label>
              <DatePicker value={payDate} onChange={setPayDate} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isMy ? "လက်ခံရရှိငွေ (MMK)" : "Amount Received (MMK)"}
              </label>
              <Input
                type="number"
                required
                min={1}
                placeholder="0"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100 h-10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "ငွေလက်ခံရရှိသည့် နည်းလမ်း" : "Received Via"}
            </label>
            <PaymentMethodPicker value={payMethod} onChange={setPayMethod} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {isMy ? "မှတ်ချက် (ထည့်လိုကထည့်ပါ)" : "Note (Optional)"}
            </label>
            <Input
              placeholder={
                isMy
                  ? "ဥပမာ - KPay ဖြင့် လွှဲပေးငွေ"
                  : "e.g. Paid via KPay transfer"
              }
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
            />
          </div>

          <SubmitButton
            variant="emerald"
            loading={isPending}
            loadingText={
              isMy ? "ငွေလက်ခံစာရင်း သိမ်းနေပါသည်..." : "Recording payment..."
            }
          >
            {isMy ? "ငွေလက်ခံစာရင်း သိမ်းမည်" : "Confirm Payment Received"}
          </SubmitButton>
        </form>
      </BottomDrawer>
    </div>
  );
}
