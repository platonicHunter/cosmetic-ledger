"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import {
  formatMMK,
  getPaymentMethodMeta,
  type PaymentMethodValue,
} from "@/lib/constants";
import { formatDateShort } from "@/lib/date";
import { ArrowLeft, Pencil, Wallet, Trash2, Phone } from "lucide-react";
import { createCustomerPaymentAction, deleteCustomerPaymentAction, updateCustomerAction } from "@/actions/customer.action";

type OrderRow = {
  id: string;
  date: string;
  createdAt: string;
  totalAmount: number;
  paidAmount: number;
  status: string;
  note: string | null;
  hasLinkedPayments: boolean;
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

export default function CustomerDetailClient({
  customer,
  orders,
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
  payments: PaymentRow[];
  todayISO: string;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [openingBalance, setOpeningBalance] = useState(
    String(customer.openingBalance)
  );
  const [note, setNote] = useState(customer.note ?? "");

  const [payOpen, setPayOpen] = useState(false);
  const [payDate, setPayDate] = useState(todayISO);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethodValue>("CASH");
  const [payNote, setPayNote] = useState("");
  const [isPending, startTransition] = useTransition();

  const totalOrdered = orders.reduce((s, o) => s + o.totalAmount, 0);
  const legacyPaid = orders
    .filter((o) => !o.hasLinkedPayments && o.paidAmount > 0)
    .reduce((s, o) => s + o.paidAmount, 0);
  const loggedPaid = payments.reduce((s, p) => s + p.amount, 0);
  const totalPaid = legacyPaid + loggedPaid;
  const balanceDue = customer.openingBalance + totalOrdered - totalPaid;

  function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateCustomerAction(customer.id, {
        name,
        phone,
        openingBalance: Number(openingBalance || 0),
        note,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setEditOpen(false);
        toast.success("Customer updated");
      }
    });
  }

  function handlePay(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createCustomerPaymentAction({
        customerId: customer.id,
        date: payDate,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        note: payNote,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setPayOpen(false);
        setPayAmount("");
        setPayNote("");
        toast.success("Payment recorded");
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div className="space-y-1">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-rose-300 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Customers</span>
          </Link>
          <h1 className="text-2xl font-bold text-white">{customer.name}</h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            {customer.phone && (
              <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                <Phone className="w-3 h-3 text-rose-400" />
                {customer.phone}
              </span>
            )}
            {customer.note && <span>{customer.note}</span>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-slate-200 border border-[#2C334D] rounded-2xl inline-flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPayDate(todayISO);
              setPayAmount(balanceDue > 0 ? String(balanceDue) : "");
              setPayOpen(true);
            }}
            className="px-4 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl inline-flex items-center gap-1.5"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* Balance Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Opening Balance</p>
          <p className="font-mono text-base font-bold text-slate-200 mt-1">
            {formatMMK(customer.openingBalance)}
          </p>
        </div>
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Total Orders</p>
          <p className="font-mono text-base font-bold text-white mt-1">
            {formatMMK(totalOrdered)}
          </p>
        </div>
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4">
          <p className="text-xs text-slate-400">Total Paid</p>
          <p className="font-mono text-base font-bold text-emerald-300 mt-1">
            {formatMMK(totalPaid)}
          </p>
        </div>
        <div className="bg-[#171B2B] border border-amber-500/45 rounded-2xl p-4">
          <p className="text-xs text-slate-400">Remaining Credit Due</p>
          <p className="font-mono text-base font-bold text-amber-300 mt-1">
            {formatMMK(balanceDue)}
          </p>
        </div>
      </div>

      {/* Two-Column History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 animate-fade-up delay-150">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3.5">
          <h2 className="font-bold text-base text-white">
            Sales Orders ({orders.length})
          </h2>
          {orders.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No orders yet.</p>
          ) : (
            <div className="space-y-2.5">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">
                        #{ord.id.slice(-6).toUpperCase()}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                          ord.status === "PAID"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                            : ord.status === "PARTIAL"
                            ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                            : "bg-rose-500/15 text-rose-300 border-rose-500/35"
                        }`}
                      >
                        {ord.status}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-200 mt-1 truncate">
                      {ord.itemsSummary}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatDateShort(ord.date)}
                      {ord.note ? ` • ${ord.note}` : ""}
                    </p>
                  </div>
                  <p className="font-mono font-bold text-sm text-slate-100 shrink-0">
                    {formatMMK(ord.totalAmount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 space-y-3.5">
          <h2 className="font-bold text-base text-white">
            Payments Received ({payments.length})
          </h2>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">
              No payments recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {payments.map((p) => {
                const meta = getPaymentMethodMeta(p.paymentMethod);
                return (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-2xl bg-[#0F121D] border border-[#262C42] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-emerald-300">
                          {formatMMK(p.amount)}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {formatDateShort(p.date)}
                        {p.note ? ` • ${p.note}` : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (!confirm("Void this payment record?")) return;
                        startTransition(async () => {
                          const res = await deleteCustomerPaymentAction(p.id);
                          if (res?.error) toast.error(res.error);
                          else toast.success("Payment voided");
                        });
                      }}
                      className="p-2 rounded-xl text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Edit Customer Drawer */}
      <BottomDrawer
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Customer"
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
            />
            <div>
              <input
                type="number"
                min={0}
                placeholder="Previous Opening Due"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
              />
            </div>
          </div>
          <input
            type="text"
            placeholder="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 text-white font-semibold rounded-2xl"
          >
            Save Changes
          </button>
        </form>
      </BottomDrawer>

      {/* Payment Drawer */}
      <BottomDrawer
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`Receive Payment — ${customer.name}`}
      >
        <form onSubmit={handlePay} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Payment Date
              </label>
              <DatePicker value={payDate} onChange={setPayDate} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Amount (MMK)
              </label>
              <input
                type="number"
                required
                min={1}
                placeholder="Amount"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10"
              />
            </div>
          </div>
          <PaymentMethodPicker value={payMethod} onChange={setPayMethod} />
          <input
            type="text"
            placeholder="Note"
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-emerald-600 text-white font-semibold rounded-2xl"
          >
            Save Payment
          </button>
        </form>
      </BottomDrawer>
    </div>
  );
}