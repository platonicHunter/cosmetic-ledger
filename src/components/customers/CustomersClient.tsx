"use client";

import Link from "next/link";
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
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import {
  Users,
  Plus,
  Search,
  Phone,
  ArrowUpRight,
  Wallet,
  CheckCircle2,
  Archive,
  RotateCcw,
} from "lucide-react";

export type CustomerSummary = {
  id: string;
  name: string;
  phone: string | null;
  openingBalance: number;
  note: string | null;
  isArchived: boolean;
  totalOrdered: number;
  totalPaid: number;
  balanceDue: number;
};

export default function CustomersClient({
  customers,
  todayISO,
}: {
  customers: CustomerSummary[];
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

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
          isMy ? "ဝယ်သူစာရင်း ထည့်သွင်းပြီးပါပြီ" : "Customer added successfully",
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

  return (
    <div className="max-w-5xl mx-auto space-y-6">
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
            <div>
              <p className="text-xs text-slate-400">
                {isMy ? "ရရန်ကျန်ငွေ စုစုပေါင်း" : "Total Receivable"}
              </p>
              <p className="font-mono text-base sm:text-xl font-bold text-amber-300 mt-0.5">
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
            <div>
              <p className="text-xs text-slate-400">
                {isMy ? "ရရှိပြီးငွေ စုစုပေါင်း" : "Total Collected"}
              </p>
              <p className="font-mono text-base sm:text-xl font-bold text-emerald-300 mt-0.5">
                {formatMMK(totalCollected)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up delay-150">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isMy
                ? "အမည် သို့မဟုတ် ဖုန်းနံပါတ် ရှာပါ..."
                : "Search name or phone..."
            }
            className="pl-9 rounded-xl bg-[#171B2B] border-[#2C334D] text-slate-100 placeholder:text-slate-500"
          />
        </div>

        <div className="flex items-center gap-2">
          {(
            [
              { id: "ALL", label: isMy ? "အသုံးပြုဆဲ" : "Active" },
              { id: "DUE", label: isMy ? "အကြွေးကျန်ရှိသူ" : "Has Balance Due" },
              { id: "ARCHIVED", label: isMy ? "သိမ်းဆည်းထား" : "Archived" },
            ] as const
          ).map((f) => (
            <Button
              key={f.id}
              type="button"
              size="sm"
              variant={filter === f.id ? "default" : "outline"}
              onClick={() => setFilter(f.id)}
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
      </div>

      {/* Desktop Table View + Mobile Card View */}
      {visible.length === 0 ? (
        <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
          <CardContent className="p-10 text-center text-sm text-slate-400">
            {isMy ? "ဝယ်သူစာရင်း မတွေ့ပါ။" : "No customers found."}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block bg-[#171B2B] border-[#2C334D] rounded-3xl overflow-hidden animate-fade-up delay-225">
            <Table>
              <TableHeader>
                <TableRow className="border-[#262C42] hover:bg-transparent">
                  <TableHead className="text-slate-400">
                    {isMy ? "ဝယ်သူအမည်" : "Customer"}
                  </TableHead>
                  <TableHead className="text-right text-slate-400">
                    {isMy ? "ဝယ်ယူငွေ စုစုပေါင်း" : "Total Taken"}
                  </TableHead>
                  <TableHead className="text-right text-slate-400">
                    {isMy ? "ပေးချေပြီးငွေ" : "Total Paid"}
                  </TableHead>
                  <TableHead className="text-right text-slate-400">
                    {isMy ? "လက်ကျန်အကြွေး" : "Balance Due"}
                  </TableHead>
                  <TableHead className="text-right text-slate-400">
                    {isMy ? "လုပ်ဆောင်ချက်" : "Actions"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((c) => (
                  <TableRow
                    key={c.id}
                    className="border-[#262C42] hover:bg-[#1C2134]"
                  >
                    <TableCell>
                      <Link
                        href={`/customers/${c.id}`}
                        className="font-bold text-white hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
                      >
                        {c.name}
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                      </Link>
                      {c.phone && (
                        <p className="font-mono text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" />
                          {c.phone}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-slate-200">
                      {formatMMK(c.openingBalance + c.totalOrdered)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-emerald-300">
                      {formatMMK(c.totalPaid)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant="outline"
                        className={`font-mono ${
                          c.balanceDue > 0
                            ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                            : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                        }`}
                      >
                        {c.balanceDue > 0
                          ? formatMMK(c.balanceDue)
                          : isMy
                            ? "ရှင်းပြီး"
                            : "Settled"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!c.isArchived && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPayTarget(c);
                              setPayDate(todayISO);
                              setPayAmount(
                                c.balanceDue > 0 ? String(c.balanceDue) : "",
                              );
                              setPayMethod("CASH");
                              setPayNote("");
                            }}
                            className="rounded-xl text-xs bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35"
                          >
                            {isMy ? "ငွေလက်ခံမည်" : "Receive Payment"}
                          </Button>
                        )}
                        <Link
                          href={`/customers/${c.id}`}
                          className="inline-flex items-center justify-center h-8 px-3 rounded-xl text-xs font-medium bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
                        >
                          {isMy ? "စာရင်းချုပ်" : "Ledger"}
                        </Link>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await toggleArchiveCustomerAction(
                                c.id,
                              );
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
                            })
                          }
                          className="h-8 w-8 rounded-xl text-slate-400 hover:text-amber-300 hover:bg-[#232940]"
                          title={
                            c.isArchived
                              ? isMy
                                ? "ပြန်ဖွင့်မည်"
                                : "Restore"
                              : isMy
                                ? "ပိတ်သိမ်းမည်"
                                : "Archive"
                          }
                        >
                          {c.isArchived ? (
                            <RotateCcw className="w-3.5 h-3.5" />
                          ) : (
                            <Archive className="w-3.5 h-3.5" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3 animate-fade-up delay-225">
            {visible.map((c) => (
              <Card
                key={c.id}
                className="bg-[#171B2B] border-[#2C334D] rounded-3xl"
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/customers/${c.id}`}
                        className="font-bold text-white hover:text-rose-300 inline-flex items-center gap-1"
                      >
                        {c.name}
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                      </Link>
                      {c.phone && (
                        <p className="font-mono text-xs text-slate-400 mt-0.5">
                          {c.phone}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className={`font-mono ${
                        c.balanceDue > 0
                          ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                          : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                      }`}
                    >
                      {c.balanceDue > 0
                        ? `${isMy ? "ကျန်" : "Due"}: ${formatMMK(c.balanceDue)}`
                        : isMy
                          ? "ရှင်းပြီး"
                          : "Settled"}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {isMy ? "ဝယ်ယူငွေ" : "Taken"}:{" "}
                      <strong className="font-mono text-slate-200">
                        {formatMMK(c.openingBalance + c.totalOrdered)}
                      </strong>
                    </span>
                    <span>
                      {isMy ? "ပေးချေပြီး" : "Paid"}:{" "}
                      <strong className="font-mono text-emerald-300">
                        {formatMMK(c.totalPaid)}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {!c.isArchived && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setPayTarget(c);
                          setPayDate(todayISO);
                          setPayAmount(
                            c.balanceDue > 0 ? String(c.balanceDue) : "",
                          );
                          setPayMethod("CASH");
                          setPayNote("");
                        }}
                        className="flex-1 rounded-xl text-xs bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                      >
                        {isMy ? "ငွေလက်ခံမည်" : "Receive Payment"}
                      </Button>
                    )}
                    <Link
                      href={`/customers/${c.id}`}
                      className="flex-1 inline-flex items-center justify-center h-8 px-3 rounded-xl text-xs font-medium bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
                    >
                      {isMy ? "စာရင်းကြည့်ရန်" : "View Ledger"}
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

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
              {isMy ? "ဖုန်းနံပါတ် (ထည့်လိုကထည့်ပါ)" : "Phone Number (Optional)"}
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