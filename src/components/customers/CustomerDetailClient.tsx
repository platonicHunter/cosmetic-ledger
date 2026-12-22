"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  updateCustomerAction,
  createCustomerPaymentAction,
  deleteCustomerPaymentAction,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatMMK,
  getPaymentMethodMeta,
  type PaymentMethodValue,
} from "@/lib/constants";
import { formatDateShort, formatDateTime } from "@/lib/date";
import { ArrowLeft, Pencil, Wallet, Trash2, Phone, Ban } from "lucide-react";

type OrderRow = {
  id: string;
  date: string;
  createdAt: string;
  totalAmount: number;
  paidAmount: number;
  status: string;
  note: string | null;
  itemsSummary: string;
  hasLinkedPayments: boolean;
};

type VoidedOrderRow = {
  id: string;
  date: string;
  deletedAt: string;
  voidReason: string | null;
  totalAmount: number;
  paidAmount: number;
  itemsSummary: string;
};

type PaymentRow = {
  id: string;
  date: string;
  createdAt: string;
  amount: number;
  paymentMethod: string;
  note: string | null;
  orderId: string | null;
};

type LedgerEntry = {
  key: string;
  date: string;
  sortTime: string;
  kind: "OPENING" | "ORDER" | "PAYMENT";
  title: string;
  subtitle?: string;
  taken: number;
  paid: number;
  paymentMethod?: string;
  paymentId?: string;
  runningBalance: number;
};

export default function CustomerDetailClient({
  customer,
  orders,
  voidedOrders = [],
  payments,
  todayISO,
}: {
  customer: {
    id: string;
    name: string;
    phone: string | null;
    openingBalance: number;
    note: string | null;
  };
  orders: OrderRow[];
  voidedOrders?: VoidedOrderRow[];
  payments: PaymentRow[];
  todayISO: string;
}) {
  const { lang } = useLanguage();
  const isMy = lang === "my";

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [openingBalance, setOpeningBalance] = useState(
    String(customer.openingBalance),
  );
  const [note, setNote] = useState(customer.note ?? "");

  const [payOpen, setPayOpen] = useState(false);
  const [payDate, setPayDate] = useState(todayISO);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethodValue>("CASH");
  const [payNote, setPayNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const totalOrdered = orders.reduce((s, o) => s + o.totalAmount, 0);
  const legacyPaid = orders.reduce(
    (s, o) => s + (!o.hasLinkedPayments && o.paidAmount > 0 ? o.paidAmount : 0),
    0,
  );
  const totalPaid = payments.reduce((s, p) => s + p.amount, 0) + legacyPaid;
  const balanceDue = customer.openingBalance + totalOrdered - totalPaid;

  // Build chronological timeline for running balance (active records only)
  const rawEvents: Omit<LedgerEntry, "runningBalance">[] = [];

  if (customer.openingBalance > 0) {
    rawEvents.push({
      key: "opening",
      date: "0000-00-00",
      sortTime: "0000-00-00T00:00:00Z",
      kind: "OPENING",
      title: isMy ? "ကနဦးလက်ကျန် အကြွေး" : "Opening Balance",
      subtitle: isMy ? "ယခင်လက်ကျန် စာရင်း" : "Brought forward",
      taken: customer.openingBalance,
      paid: 0,
    });
  }

  for (const o of orders) {
    rawEvents.push({
      key: `order-${o.id}`,
      date: o.date,
      sortTime: o.createdAt,
      kind: "ORDER",
      title: `${isMy ? "ဘောင်ချာ" : "Order"} #${o.id.slice(-5).toUpperCase()}`,
      subtitle: o.itemsSummary + (o.note ? ` • ${o.note}` : ""),
      taken: o.totalAmount,
      paid: !o.hasLinkedPayments ? o.paidAmount : 0,
    });
  }

  for (const p of payments) {
    rawEvents.push({
      key: `pay-${p.id}`,
      date: p.date,
      sortTime: p.createdAt,
      kind: "PAYMENT",
      title: p.orderId
        ? isMy
          ? "ဘောင်ချာ ငွေပေးချေမှု"
          : "Order Payment"
        : isMy
          ? "ငွေလက်ခံရရှိမှု"
          : "Payment Received",
      subtitle: p.note || undefined,
      taken: 0,
      paid: p.amount,
      paymentMethod: p.paymentMethod,
      paymentId: p.id,
    });
  }

  rawEvents.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return a.sortTime.localeCompare(b.sortTime);
  });

  let running = 0;
  const timeline: LedgerEntry[] = rawEvents
    .map((ev) => {
      running = running + ev.taken - ev.paid;
      return { ...ev, runningBalance: running };
    })
    .reverse();

  function getStatusLabel(status: string) {
    if (status === "PAID") return isMy ? "ငွေချေပြီး" : "PAID";
    if (status === "PARTIAL") return isMy ? "တစ်ဝက်ပေး" : "PARTIAL";
    return isMy ? "အကြွေး" : "UNPAID";
  }

  function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      const res = await updateCustomerAction(customer.id, {
        name,
        phone,
        openingBalance: Number(openingBalance || 0),
        note,
      });
      if (res?.error) toast.error(res.error);
      else {
        toast.success(
          isMy ? "ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ" : "Customer updated",
        );
        setEditOpen(false);
      }
    });
  }

  function handleReceivePayment(e: React.FormEvent) {
    e.preventDefault();
    if (isPending) return;
    startTransition(async () => {
      const res = await createCustomerPaymentAction({
        customerId: customer.id,
        date: payDate,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        note: payNote,
      });
      if (res?.error) toast.error(res.error);
      else {
        toast.success(
          isMy ? "ငွေလက်ခံစာရင်း သိမ်းပြီးပါပြီ" : "Payment recorded",
        );
        setPayOpen(false);
        setPayAmount("");
        setPayNote("");
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div className="space-y-1">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-rose-300 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>
              {isMy ? "ဝယ်သူများ စာရင်းသို့" : "Back to Customers"}
            </span>
          </Link>
          <h1 className="text-2xl font-bold text-white">{customer.name}</h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            {customer.phone && (
              <span className="inline-flex items-center gap-1 font-mono">
                <Phone className="w-3 h-3" />
                {customer.phone}
              </span>
            )}
            {customer.note && <span>{customer.note}</span>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setEditOpen(true)}
            className="rounded-2xl bg-[#171B2B] hover:bg-[#1F253B] text-slate-200 border-[#2C334D]"
          >
            <Pencil className="w-3.5 h-3.5 mr-1.5" />
            {isMy ? "ပြင်ဆင်မည်" : "Edit"}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setPayDate(todayISO);
              setPayAmount(balanceDue > 0 ? String(balanceDue) : "");
              setPayMethod("CASH");
              setPayNote("");
              setPayOpen(true);
            }}
            className="rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Wallet className="w-3.5 h-3.5 mr-1.5" />
            {isMy ? "ငွေလက်ခံမည်" : "Receive Payment"}
          </Button>
        </div>
      </div>

      {/* Balance Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-up delay-75">
        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "ကနဦးလက်ကျန်" : "Opening Balance"}
            </p>
            <p className="font-mono text-base font-bold text-slate-200 mt-1">
              {formatMMK(customer.openingBalance)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "ဝယ်ယူငွေ စုစုပေါင်း" : "Total Taken"}
            </p>
            <p className="font-mono text-base font-bold text-white mt-1">
              {formatMMK(totalOrdered)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-[#171B2B] border-[#2C334D] rounded-2xl">
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "ပေးချေပြီးငွေ" : "Total Paid"}
            </p>
            <p className="font-mono text-base font-bold text-emerald-300 mt-1">
              {formatMMK(totalPaid)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-[#171B2B] border-amber-500/45 rounded-2xl">
          <CardContent className="p-4">
            <p className="text-xs text-slate-400">
              {isMy ? "လက်ကျန်အကြွေး" : "Remaining Due"}
            </p>
            <p className="font-mono text-base font-bold text-amber-300 mt-1">
              {formatMMK(balanceDue)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs: Timeline / Orders / Payments / Voided */}
      <Tabs
        defaultValue="timeline"
        className="space-y-4 animate-fade-up delay-150"
      >
        <TabsList className="bg-[#111420] border border-[#262C42] rounded-2xl p-1 h-auto max-w-full overflow-x-auto no-scrollbar justify-start">
          <TabsTrigger
            value="timeline"
            className="rounded-xl text-xs px-3.5 py-2 data-[state=active]:bg-[#1D2338] data-[state=active]:text-white"
          >
            {isMy
              ? `နေ့စဉ် စာရင်းရှင်းတမ်း (${timeline.length})`
              : `Day-by-Day Ledger (${timeline.length})`}
          </TabsTrigger>
          <TabsTrigger
            value="orders"
            className="rounded-xl text-xs px-3.5 py-2 data-[state=active]:bg-[#1D2338] data-[state=active]:text-white"
          >
            {isMy
              ? `အရောင်းဘောင်ချာများ (${orders.length})`
              : `Orders (${orders.length})`}
          </TabsTrigger>
          <TabsTrigger
            value="payments"
            className="rounded-xl text-xs px-3.5 py-2 data-[state=active]:bg-[#1D2338] data-[state=active]:text-white"
          >
            {isMy
              ? `ငွေပေးချေမှုများ (${payments.length})`
              : `Payments (${payments.length})`}
          </TabsTrigger>
          <TabsTrigger
            value="voided"
            className="rounded-xl text-xs px-3.5 py-2 text-rose-300/80 data-[state=active]:bg-rose-500/20 data-[state=active]:text-rose-200"
          >
            {isMy
              ? `ပယ်ဖျက်ပြီး (${voidedOrders.length})`
              : `Voided (${voidedOrders.length})`}
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Combined Running Ledger */}
        <TabsContent value="timeline">
          <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl overflow-hidden">
            {timeline.length === 0 ? (
              <CardContent className="p-8 text-center text-sm text-slate-400">
                {isMy
                  ? "စာရင်းမှတ်တမ်း မရှိသေးပါ။"
                  : "No transactions yet."}
              </CardContent>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-[#262C42] hover:bg-transparent">
                      <TableHead className="text-slate-400">
                        {isMy ? "ရက်စွဲ" : "Date"}
                      </TableHead>
                      <TableHead className="text-slate-400">
                        {isMy ? "အကြောင်းအရာ" : "Details"}
                      </TableHead>
                      <TableHead className="text-right text-slate-400">
                        {isMy ? "ဝယ်ယူ (+)" : "Taken (+)"}
                      </TableHead>
                      <TableHead className="text-right text-slate-400">
                        {isMy ? "ပေးချေ (-)" : "Paid (-)"}
                      </TableHead>
                      <TableHead className="text-right text-slate-400">
                        {isMy ? "လက်ကျန်" : "Balance"}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {timeline.map((row) => {
                      const payMeta = row.paymentMethod
                        ? getPaymentMethodMeta(row.paymentMethod)
                        : null;
                      return (
                        <TableRow
                          key={row.key}
                          className="border-[#262C42] hover:bg-[#1C2134]"
                        >
                          <TableCell className="whitespace-nowrap text-xs text-slate-300">
                            {row.date === "0000-00-00"
                              ? isMy
                                ? "ကနဦး"
                                : "Opening"
                              : formatDateShort(row.date)}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-white">
                                {row.title}
                              </span>
                              {payMeta && (
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] ${payMeta.badgeClass}`}
                                >
                                  {payMeta.shortLabel}
                                </Badge>
                              )}
                            </div>
                            {row.subtitle && (
                              <p className="text-xs text-slate-400 mt-0.5 max-w-md truncate">
                                {row.subtitle}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm text-slate-100">
                            {row.taken > 0 ? formatMMK(row.taken) : "—"}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm text-emerald-400">
                            {row.paid > 0 ? `-${formatMMK(row.paid)}` : "—"}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm font-bold text-amber-300">
                            {formatMMK(row.runningBalance)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Tab 2: Orders Only */}
        <TabsContent value="orders">
          <div className="space-y-2.5">
            {orders.length === 0 ? (
              <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
                <CardContent className="p-8 text-center text-sm text-slate-400">
                  {isMy
                    ? "ဤဝယ်သူအတွက် အရောင်းဘောင်ချာ မရှိသေးပါ။"
                    : "No orders recorded for this customer."}
                </CardContent>
              </Card>
            ) : (
              orders.map((o) => (
                <Card
                  key={o.id}
                  className="bg-[#171B2B] border-[#2C334D] rounded-2xl"
                >
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-white">
                          {formatDateShort(o.date)}
                        </span>
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            o.status === "PAID"
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                              : o.status === "PARTIAL"
                                ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                                : "bg-rose-500/15 text-rose-300 border-rose-500/35"
                          }`}
                        >
                          {getStatusLabel(o.status)}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {o.itemsSummary}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="font-bold text-sm text-white">
                        {formatMMK(o.totalAmount)}
                      </p>
                      <p className="text-xs text-slate-400">
                        {isMy ? "ဝယ်စဉ်ပေးငွေ" : "Paid at sale"}:{" "}
                        {formatMMK(o.paidAmount)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* Tab 3: Payments Only */}
        <TabsContent value="payments">
          <div className="space-y-2.5">
            {payments.length === 0 ? (
              <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
                <CardContent className="p-8 text-center text-sm text-slate-400">
                  {isMy
                    ? "ငွေပေးချေမှု မှတ်တမ်း မရှိသေးပါ။"
                    : "No payments recorded yet."}
                </CardContent>
              </Card>
            ) : (
              payments.map((p) => {
                const meta = getPaymentMethodMeta(p.paymentMethod);
                return (
                  <Card
                    key={p.id}
                    className="bg-[#171B2B] border-[#2C334D] rounded-2xl"
                  >
                    <CardContent className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-emerald-300">
                            {formatMMK(p.amount)}
                          </span>
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${meta.badgeClass}`}
                          >
                            {meta.shortLabel}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {formatDateShort(p.date)}
                          {p.note ? ` • ${p.note}` : ""}
                        </p>
                      </div>

                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => {
                          const msg = isMy
                            ? "ဤငွေပေးချေမှု မှတ်တမ်းကို ပယ်ဖျက်ရန် သေချာပါသလား?"
                            : "Void this payment entry?";
                          if (!confirm(msg)) return;
                          startTransition(async () => {
                            const res = await deleteCustomerPaymentAction(p.id);
                            if (res?.error) toast.error(res.error);
                            else
                              toast.success(
                                isMy ? "ပယ်ဖျက်ပြီးပါပြီ" : "Payment voided",
                              );
                          });
                        }}
                        className="h-8 w-8 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                        title={isMy ? "ပယ်ဖျက်မည်" : "Void"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* Tab 4: Voided Vouchers Audit History */}
        <TabsContent value="voided">
          <div className="space-y-2.5">
            {voidedOrders.length === 0 ? (
              <Card className="bg-[#171B2B] border-[#2C334D] rounded-3xl">
                <CardContent className="p-8 text-center text-sm text-slate-400">
                  {isMy
                    ? "ဤဝယ်သူအတွက် ပယ်ဖျက်ထားသော ဘောင်ချာ မရှိပါ။"
                    : "No voided vouchers for this customer."}
                </CardContent>
              </Card>
            ) : (
              voidedOrders.map((vo) => (
                <Card
                  key={vo.id}
                  className="bg-[#151826] border-rose-500/30 rounded-2xl"
                >
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-400 line-through">
                            #{vo.id.slice(-6).toUpperCase()}
                          </span>
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-rose-500/15 text-rose-300 border-rose-500/40"
                          >
                            {isMy ? "ပယ်ဖျက်ပြီး" : "VOIDED"}
                          </Badge>
                          <span className="text-xs text-slate-400">
                            {formatDateShort(vo.date)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          {vo.itemsSummary}
                        </p>
                      </div>

                      <div className="text-right font-mono shrink-0">
                        <p className="font-bold text-sm text-slate-400 line-through">
                          {formatMMK(vo.totalAmount)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {isMy ? "မူလပေးငွေ" : "Paid"}:{" "}
                          {formatMMK(vo.paidAmount)}
                        </p>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs flex items-start gap-2">
                      <Ban className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-rose-100 break-words">
                          <span className="font-semibold text-rose-300 mr-1">
                            {isMy ? "အကြောင်းအရင်း:" : "Void Reason:"}
                          </span>
                          {vo.voidReason ||
                            (isMy ? "မှတ်ချက်မပါရှိပါ" : "No reason recorded")}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {isMy ? "ပယ်ဖျက်ချိန်" : "Voided"}:{" "}
                          {formatDateTime(vo.deletedAt)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit Customer Drawer */}
      <BottomDrawer
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={isMy ? "ဝယ်သူ အချက်အလက် ပြင်ဆင်ရန်" : "Edit Customer"}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <Input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              placeholder={isMy ? "ဖုန်းနံပါတ်" : "Phone"}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
            />
            <Input
              type="number"
              min={0}
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="rounded-2xl bg-[#0E111B] border-[#2B324B] font-mono text-slate-100"
            />
          </div>
          <Input
            placeholder={isMy ? "မှတ်ချက်" : "Note"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
          />
          <SubmitButton
            loading={isPending}
            loadingText={
              isMy ? "ပြင်ဆင်သိမ်းဆည်းနေပါသည်..." : "Saving changes..."
            }
          >
            {isMy ? "ပြင်ဆင်မှု သိမ်းမည်" : "Save Changes"}
          </SubmitButton>
        </form>
      </BottomDrawer>

      {/* Receive Payment Drawer */}
      <BottomDrawer
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={
          isMy
            ? `ငွေလက်ခံရန် — ${customer.name}`
            : `Receive Payment — ${customer.name}`
        }
        subtitle={
          isMy
            ? `လက်ကျန် အကြွေးငွေ: ${formatMMK(balanceDue)}`
            : `Remaining balance: ${formatMMK(balanceDue)}`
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
                {isMy ? "ငွေပမာဏ (MMK)" : "Amount (MMK)"}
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

          <PaymentMethodPicker value={payMethod} onChange={setPayMethod} />

          <Input
            placeholder={
              isMy ? "မှတ်ချက် (ထည့်လိုကထည့်ပါ)" : "Note (optional)"
            }
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            className="rounded-2xl bg-[#0E111B] border-[#2B324B] text-slate-100"
          />

          <SubmitButton
            variant="emerald"
            loading={isPending}
            loadingText={
              isMy ? "ငွေလက်ခံစာရင်း သိမ်းနေပါသည်..." : "Recording payment..."
            }
          >
            {isMy ? "ငွေလက်ခံစာရင်း သိမ်းမည်" : "Confirm Payment"}
          </SubmitButton>
        </form>
      </BottomDrawer>
    </div>
  );
}