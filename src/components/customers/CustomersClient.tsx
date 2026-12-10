"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import BottomDrawer from "@/components/shared/BottomDrawer";
import DatePicker from "@/components/shared/DatePicker";
import PaymentMethodPicker from "@/components/shared/PaymentMethodPicker";
import { formatMMK, type PaymentMethodValue } from "@/lib/constants";
import {
  Users,
  Plus,
  Search,
  Phone,
  ArrowUpRight,
  Wallet,
  Archive,
  RotateCcw,
} from "lucide-react";
import { createCustomerAction, createCustomerPaymentAction, toggleArchiveCustomerAction } from "@/actions/customer.action";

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
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [onlyDue, setOnlyDue] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Create Customer Drawer
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");

  // Quick Record Customer Payment Drawer
  const [payTarget, setPayTarget] = useState<CustomerSummary | null>(null);
  const [payDate, setPayDate] = useState(todayISO);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethodValue>("CASH");
  const [payNote, setPayNote] = useState("");

  const activeCustomers = customers.filter((c) => !c.isArchived);
  const totalReceivable = activeCustomers.reduce(
    (sum, c) => sum + Math.max(0, c.balanceDue),
    0
  );

  const visible = customers.filter((c) => {
    if (!showArchived && c.isArchived) return false;
    if (showArchived && !c.isArchived) return false;
    if (onlyDue && c.balanceDue <= 0) return false;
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
    startTransition(async () => {
      const res = await createCustomerAction({
        name,
        phone,
        openingBalance: 0,
        note,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setAddOpen(false);
        setName("");
        setPhone("");
        setNote("");
        toast.success("Customer added successfully");
      }
    });
  }

  function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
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
        toast.success(`Payment received from ${payTarget.name}`);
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
            Customers &amp; Credit Ledger
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Track customer orders, credit dues, and debt collections
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="px-4 py-2.5 text-xs font-semibold bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl shadow-lg shadow-rose-950/50 inline-flex items-center gap-1.5 self-start sm:self-auto transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Customer</span>
        </button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#282F47] text-rose-400 hidden sm:block">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Active Customers</p>
            <p className="text-xl font-bold text-white mt-0.5">
              {activeCustomers.length}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOnlyDue((v) => !v)}
          className={`text-left bg-[#171B2B] border rounded-2xl p-4 flex items-center gap-3.5 transition-all ${
            onlyDue
              ? "border-amber-400 bg-[#1E2336]"
              : "border-[#2C334D] hover:border-amber-500/45"
          }`}
        >
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 hidden sm:block">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Total Receivable Due</p>
            <p className="font-mono text-lg sm:text-xl font-bold text-amber-300 mt-0.5">
              {formatMMK(totalReceivable)}
            </p>
          </div>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 animate-fade-up delay-150">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer name or phone..."
            className="w-full pl-9 pr-3 py-2 bg-[#171B2B] border border-[#2C334D] rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyDue((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
              onlyDue
                ? "bg-amber-500/20 text-amber-300 border-amber-500/45"
                : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
            }`}
          >
            {onlyDue ? "Showing Due Only" : "Credit Due Only"}
          </button>

          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
              showArchived
                ? "bg-rose-500/20 text-rose-300 border-rose-500/45"
                : "bg-[#171B2B] text-slate-400 border-[#2C334D] hover:text-slate-200"
            }`}
          >
            {showArchived ? "Showing Archived" : "Show Archived"}
          </button>
        </div>
      </div>

      {/* Customer Cards */}
      <div className="space-y-3 animate-fade-up delay-225">
        {visible.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
            <p className="text-sm text-slate-400">No customers found.</p>
          </div>
        ) : (
          visible.map((c) => (
            <div
              key={c.id}
              className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/50 rounded-3xl p-4 sm:p-5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={`/customers/${c.id}`}
                    className="font-bold text-base text-white hover:text-rose-300 inline-flex items-center gap-1 transition-colors"
                  >
                    <span>{c.name}</span>
                    <ArrowUpRight className="w-4 h-4 text-rose-400" />
                  </Link>
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                      c.balanceDue > 0
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    }`}
                  >
                    {c.balanceDue > 0
                      ? `Due: ${formatMMK(c.balanceDue)}`
                      : "Settled"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                  {c.phone && (
                    <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                      <Phone className="w-3 h-3 text-rose-400" />
                      {c.phone}
                    </span>
                  )}
                  <span>
                    Orders:{" "}
                    <strong className="font-mono text-slate-200">
                      {formatMMK(c.totalOrdered)}
                    </strong>
                  </span>
                  <span>
                    Paid:{" "}
                    <strong className="font-mono text-emerald-300">
                      {formatMMK(c.totalPaid)}
                    </strong>
                  </span>
                  {c.note && <span className="text-slate-500">• {c.note}</span>}
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                {!c.isArchived && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayTarget(c);
                      setPayDate(todayISO);
                      setPayAmount(c.balanceDue > 0 ? String(c.balanceDue) : "");
                      setPayMethod("CASH");
                      setPayNote("");
                    }}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 transition-colors"
                  >
                    Record Payment
                  </button>
                )}

                <Link
                  href={`/customers/${c.id}`}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] transition-colors"
                >
                  Ledger
                </Link>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await toggleArchiveCustomerAction(c.id);
                      if (res?.error) toast.error(res.error);
                      else
                        toast.success(
                          c.isArchived
                            ? "Customer restored"
                            : "Customer archived"
                        );
                    })
                  }
                  className="p-2 rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-300 hover:text-amber-300 border border-[#2C334D] transition-colors"
                  title={c.isArchived ? "Restore" : "Archive"}
                >
                  {c.isArchived ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Customer Drawer */}
      <BottomDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Customer"
        subtitle="Save customer contact details for sales and credit tracking"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Customer / Reseller Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Ma Su Myat"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Phone Number (Optional)
            </label>
            <input
              type="text"
              placeholder="09..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Note (Optional)
            </label>
            <input
              type="text"
              placeholder="Address, Viber, delivery preference"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-semibold rounded-2xl transition-all"
          >
            Save Customer
          </button>
        </form>
      </BottomDrawer>

      {/* Record Customer Payment Drawer */}
      <BottomDrawer
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={payTarget ? `Receive Payment — ${payTarget.name}` : ""}
        subtitle={
          payTarget
            ? `Current credit balance due: ${formatMMK(payTarget.balanceDue)}`
            : ""
        }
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
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 h-10 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Received Via
            </label>
            <PaymentMethodPicker value={payMethod} onChange={setPayMethod} />
          </div>

          <input
            type="text"
            placeholder="Reference / Transfer note (optional)"
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-2xl transition-all"
          >
            Save Customer Payment
          </button>
        </form>
      </BottomDrawer>
    </div>
  );
}