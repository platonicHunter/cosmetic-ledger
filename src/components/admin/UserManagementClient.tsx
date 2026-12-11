"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createUserAction,
  createDemoShopAction,
  clearDemoShopsAction,
  updateOwnProfileAction,
  toggleUserActiveAction,
  resetUserPasswordAction,
  updateUserBillingAction,
  deleteUserAction,
  recordSubscriptionPaymentAction,
  deleteSubscriptionPaymentAction,
} from "@/actions/admin.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { formatMMK, PAYMENT_METHODS } from "@/lib/constants";
import { getTodayYangonISO } from "@/lib/date";
import {
  UserPlus,
  Search,
  KeyRound,
  Wallet,
  Power,
  Trash2,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertTriangle,
  CalendarClock,
  Clock,
  ReceiptText,
  BadgeDollarSign,
  Sparkles,
} from "lucide-react";

export type SubscriptionPaymentRow = {
  id: string;
  amount: number;
  paymentMethod: string;
  monthsAdded: number;
  paidDate: string;
  note: string | null;
};

export type ManagedUserRow = {
  id: string;
  name: string;
  username: string;
  isActive: boolean;
  monthlyFee: number;
  paidAmount: number;
  billingNote: string | null;
  subscriptionEndsAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  productCount: number;
  orderCount: number;
  payments: SubscriptionPaymentRow[];
};

function addMonthsISO(baseISO: string, months: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function getDaysDiff(fromISO: string, toISO: string): number {
  const a = Date.parse(`${fromISO}T00:00:00Z`);
  const b = Date.parse(`${toISO}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

function formatRelativeTime(isoString: string | null): string {
  if (!isoString) return "Never logged in";
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function getShopHealth(lastLoginAt: string | null) {
  if (!lastLoginAt) {
    return { label: "Never Active", dot: "bg-slate-500" };
  }
  const inactiveDays = Math.floor(
    (Date.now() - new Date(lastLoginAt).getTime()) / 86400000,
  );
  if (inactiveDays === 0) {
    return { label: "Healthy", dot: "bg-emerald-400" };
  }
  if (inactiveDays <= 6) {
    return { label: "Normal", dot: "bg-sky-400" };
  }
  return { label: "At Risk (7d+)", dot: "bg-amber-400" };
}

export default function UserManagementClient({
  currentAdmin,
  users,
}: {
  currentAdmin: { id: string; name: string; username: string };
  users: ManagedUserRow[];
}) {
  const todayISO = getTodayYangonISO();

  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<
    "ALL" | "ACTIVE" | "EXPIRED" | "DISABLED"
  >("ALL");
  const [isPending, startTransition] = useTransition();

  // Admin Own Profile Drawer
  const [profileOpen, setProfileOpen] = useState(false);
  const [adminName, setAdminName] = useState(currentAdmin.name);
  const [adminUsername, setAdminUsername] = useState(currentAdmin.username);
  const [adminNewPw, setAdminNewPw] = useState("");
  const [adminConfirmPw, setAdminConfirmPw] = useState("");
  const [showAdminPw, setShowAdminPw] = useState(false);

  // Create User Drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCreatePw, setShowCreatePw] = useState(false);
  const [monthlyFee, setMonthlyFee] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState("");
  const [billingNote, setBillingNote] = useState("");

  // Reset Password Drawer
  const [pwTarget, setPwTarget] = useState<ManagedUserRow | null>(null);
  const [newPw, setNewPw] = useState("");
  const [confirmNewPw, setConfirmNewPw] = useState("");
  const [showResetPw, setShowResetPw] = useState(false);

  // Billing Settings Drawer
  const [billTarget, setBillTarget] = useState<ManagedUserRow | null>(null);
  const [billFee, setBillFee] = useState("0");
  const [billPaid, setBillPaid] = useState("0");
  const [billExpiry, setBillExpiry] = useState("");
  const [billNote, setBillNote] = useState("");

  // Record Subscription Payment Drawer
  const [payTarget, setPayTarget] = useState<ManagedUserRow | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<
    "CASH" | "KPAY" | "WAVEPAY" | "AYAPAY"
  >("KPAY");
  const [payMonths, setPayMonths] = useState("1");
  const [payDate, setPayDate] = useState(todayISO);
  const [payNote, setPayNote] = useState("");

  // Payment History Drawer
  const [historyTargetId, setHistoryTargetId] = useState<string | null>(null);
  const historyTarget = users.find((u) => u.id === historyTargetId) ?? null;

  // Permanent Delete Confirmation Drawer
  const [deleteTarget, setDeleteTarget] = useState<ManagedUserRow | null>(null);
  const [confirmDeleteUsername, setConfirmDeleteUsername] = useState("");

  const hasDemoShops = users.some(
    (u) =>
      u.billingNote === "Demo Trial Account" ||
      u.username.toLowerCase().startsWith("demo"),
  );

  const expiredCount = users.filter(
    (u) => u.subscriptionEndsAt && u.subscriptionEndsAt < todayISO,
  ).length;

  const visible = users.filter((u) => {
    const isExpired = Boolean(
      u.subscriptionEndsAt && u.subscriptionEndsAt < todayISO,
    );
    if (statusTab === "ACTIVE" && (!u.isActive || isExpired)) return false;
    if (statusTab === "EXPIRED" && !isExpired) return false;
    if (statusTab === "DISABLED" && u.isActive) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createUserAction({
        name,
        username,
        password,
        confirmPassword,
        monthlyFee: Number(monthlyFee || 0),
        paidAmount: Number(paidAmount || 0),
        subscriptionEndsAt: subscriptionEndsAt || undefined,
        billingNote,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setCreateOpen(false);
        setName("");
        setUsername("");
        setPassword("");
        setConfirmPassword("");
        setMonthlyFee("0");
        setPaidAmount("0");
        setSubscriptionEndsAt("");
        setBillingNote("");
        toast.success("Shop user account created");
      }
    });
  }

  function handleSaveOwnProfile(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateOwnProfileAction({
        name: adminName,
        username: adminUsername,
        newPassword: adminNewPw,
        confirmNewPassword: adminConfirmPw,
      });
      if (res?.error) toast.error(res.error);
      else {
        setProfileOpen(false);
        setAdminNewPw("");
        setAdminConfirmPw("");
        setShowAdminPw(false);
        toast.success(
          adminNewPw.trim()
            ? "Admin profile & password updated"
            : "Admin profile updated",
        );
      }
    });
  }

  function handleResetPw(e: React.FormEvent) {
    e.preventDefault();
    if (!pwTarget) return;
    startTransition(async () => {
      const res = await resetUserPasswordAction(
        pwTarget.id,
        newPw,
        confirmNewPw,
      );
      if (res?.error) toast.error(res.error);
      else {
        toast.success(`Password reset for @${pwTarget.username}`);
        setPwTarget(null);
        setNewPw("");
        setConfirmNewPw("");
      }
    });
  }

  function handleSaveBilling(e: React.FormEvent) {
    e.preventDefault();
    if (!billTarget) return;
    startTransition(async () => {
      await updateUserBillingAction(billTarget.id, {
        monthlyFee: Number(billFee || 0),
        paidAmount: Number(billPaid || 0),
        subscriptionEndsAt: billExpiry || null,
        billingNote: billNote,
      });
      toast.success("Billing & subscription updated");
      setBillTarget(null);
    });
  }

  function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    startTransition(async () => {
      const res = await recordSubscriptionPaymentAction({
        userId: payTarget.id,
        amount: Number(payAmount || 0),
        paymentMethod: payMethod,
        monthsAdded: Number(payMonths || 0),
        paidDate: payDate,
        note: payNote,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          `Recorded ${formatMMK(Number(payAmount))} for ${payTarget.name}`,
        );
        setPayTarget(null);
      }
    });
  }

  function handlePermanentDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteUserAction(
        deleteTarget.id,
        confirmDeleteUsername,
      );
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(`Deleted account @${deleteTarget.username}`);
        setDeleteTarget(null);
        setConfirmDeleteUsername("");
      }
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Shop User Accounts
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Create user accounts, record subscription payments, and control
            access
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="px-3.5 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-slate-200 border border-[#2C334D] rounded-2xl inline-flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4 text-rose-400" />
            <span>Admin Profile</span>
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await createDemoShopAction();
                if ("error" in res) {
                  toast.error(res.error);
                } else {
                  toast.success(
                    `${
                      res.replacedCount > 0
                        ? `Replaced ${res.replacedCount} old & created `
                        : "Created "
                    }2 Demo Shops: ${res.usernames
                      .map((u) => `@${u}`)
                      .join(", ")} (Pass: 1234)`,
                  );
                }
              })
            }
            className="px-3.5 py-2.5 text-xs font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 rounded-2xl inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>+ 2 Demo Shops</span>
          </button>

          {hasDemoShops && (
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  const res = await clearDemoShopsAction();
                  if ("error" in res) {
                    toast.error(res.error);
                  } else {
                    toast.success(`Cleared ${res.deletedCount} demo shop(s)`);
                  }
                })
              }
              className="px-3 py-2.5 text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 rounded-2xl inline-flex items-center gap-1.5"
              title="Delete all demo shops and their data"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Demos</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2.5 text-xs font-semibold bg-linear-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white border border-rose-400/30 rounded-2xl shadow-lg shadow-rose-950/50 inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            <span>New Shop User</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up delay-75">
        <div className="inline-flex flex-wrap p-1 rounded-2xl bg-[#111420] border border-[#262C42] self-start">
          {(
            [
              { id: "ALL", label: `All (${users.length})` },
              {
                id: "ACTIVE",
                label: `Active (${
                  users.filter(
                    (u) =>
                      u.isActive &&
                      (!u.subscriptionEndsAt ||
                        u.subscriptionEndsAt >= todayISO),
                  ).length
                })`,
              },
              {
                id: "EXPIRED",
                label: `Expired (${expiredCount})`,
              },
              {
                id: "DISABLED",
                label: `Disabled (${users.filter((u) => !u.isActive).length})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusTab(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                statusTab === t.id
                  ? "bg-[#1D2338] text-white border border-[#343E60]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shop name or @username..."
            className="w-full pl-9 pr-3 py-2 bg-[#171B2B] border border-[#2C334D] rounded-xl text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>

      {/* User List */}
      <div className="space-y-3 animate-fade-up delay-150">
        {visible.length === 0 ? (
          <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-8 text-center">
            <p className="text-sm text-slate-400">No user accounts found.</p>
          </div>
        ) : (
          visible.map((u) => {
            const due = Math.max(0, u.monthlyFee - u.paidAmount);
            const daysLeft = u.subscriptionEndsAt
              ? getDaysDiff(todayISO, u.subscriptionEndsAt)
              : null;
            const isExpired = daysLeft !== null && daysLeft < 0;
            const isExpiringSoon =
              daysLeft !== null && daysLeft >= 0 && daysLeft <= 5;
            const health = getShopHealth(u.lastLoginAt);

            return (
              <div
                key={u.id}
                className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-base text-white">
                      {u.name}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      @{u.username}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        !u.isActive
                          ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                          : isExpired
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/45"
                            : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                      }`}
                    >
                      {!u.isActive
                        ? "DISABLED"
                        : isExpired
                          ? "EXPIRED (AUTO-LOCKED)"
                          : "ACTIVE"}
                    </span>

                    <span
                      title={`Shop Health: ${health.label}`}
                      className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0F121D] border border-[#2C334D] text-slate-300"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${health.dot}`}
                      />
                      {health.label}
                    </span>

                    {u.subscriptionEndsAt && (
                      <span
                        className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                          isExpired
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : isExpiringSoon
                              ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                              : "bg-[#0F121D] text-slate-300 border-[#2C334D]"
                        }`}
                      >
                        <CalendarClock className="w-3 h-3" />
                        <span>
                          Exp: {u.subscriptionEndsAt} (
                          {isExpired
                            ? `${Math.abs(daysLeft!)}d overdue`
                            : `${daysLeft}d left`}
                          )
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>
                      Products:{" "}
                      <strong className="font-mono text-slate-200">
                        {u.productCount}
                      </strong>
                    </span>
                    <span>
                      Orders:{" "}
                      <strong className="font-mono text-slate-200">
                        {u.orderCount}
                      </strong>
                    </span>
                    <span>
                      Fee:{" "}
                      <strong className="font-mono text-slate-200">
                        {formatMMK(u.monthlyFee)}
                      </strong>
                    </span>
                    <span>
                      Paid:{" "}
                      <strong className="font-mono text-emerald-300">
                        {formatMMK(u.paidAmount)}
                      </strong>
                    </span>
                    {due > 0 && (
                      <span className="font-mono font-semibold text-amber-300">
                        Due: {formatMMK(due)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Clock className="w-3 h-3 text-slate-500" />
                      <span>{formatRelativeTime(u.lastLoginAt)}</span>
                    </span>
                    {u.billingNote && (
                      <span className="text-slate-500">• {u.billingNote}</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end lg:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setPayTarget(u);
                      setPayAmount(
                        String(
                          due > 0 ? due : u.monthlyFee > 0 ? u.monthlyFee : "",
                        ),
                      );
                      setPayMethod("KPAY");
                      setPayMonths("1");
                      setPayDate(todayISO);
                      setPayNote("");
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1.5"
                  >
                    <BadgeDollarSign className="w-3.5 h-3.5" />
                    <span>+ Pay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHistoryTargetId(u.id)}
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] inline-flex items-center gap-1.5"
                  >
                    <ReceiptText className="w-3.5 h-3.5 text-sky-400" />
                    <span>History ({u.payments.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBillTarget(u);
                      setBillFee(String(u.monthlyFee));
                      setBillPaid(String(u.paidAmount));
                      setBillExpiry(u.subscriptionEndsAt ?? "");
                      setBillNote(u.billingNote ?? "");
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] inline-flex items-center gap-1.5"
                  >
                    <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Billing</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPwTarget(u);
                      setNewPw("");
                      setConfirmNewPw("");
                      setShowResetPw(false);
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] inline-flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Password</span>
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await toggleUserActiveAction(u.id);
                        if (res?.error) toast.error(res.error);
                        else
                          toast.success(
                            u.isActive
                              ? `Disabled @${u.username}`
                              : `Enabled @${u.username}`,
                          );
                      })
                    }
                    className={`px-3 py-2 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 ${
                      u.isActive
                        ? "bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/40"
                        : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{u.isActive ? "Disable" : "Enable"}</span>
                  </button>

                  {!u.isActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget(u);
                        setConfirmDeleteUsername("");
                      }}
                      className="px-3 py-2 text-xs font-semibold rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 inline-flex items-center gap-1.5"
                      title="Permanently delete disabled account"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Record Subscription Payment Drawer */}
      <BottomDrawer
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={payTarget ? `Record Payment — ${payTarget.name}` : ""}
        subtitle="Logs payment receipt, updates paid total, and extends subscription expiry"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Amount Received (MMK)
              </label>
              <input
                type="number"
                required
                min={1}
                placeholder="30000"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Payment Date
              </label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Payment Channel
              </label>
              <select
                value={payMethod}
                onChange={(e) =>
                  setPayMethod(
                    e.target.value as "CASH" | "KPAY" | "WAVEPAY" | "AYAPAY",
                  )
                }
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Extend Subscription
              </label>
              <select
                value={payMonths}
                onChange={(e) => setPayMonths(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
              >
                <option value="1">+1 Month</option>
                <option value="3">+3 Months</option>
                <option value="6">+6 Months</option>
                <option value="12">+1 Year (12 Months)</option>
                <option value="0">Do not extend date</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            placeholder="Transaction ID or note (e.g. KPay #8821)"
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-2xl"
          >
            Save Payment Receipt
          </button>
        </form>
      </BottomDrawer>

      {/* Subscription Payment History Drawer */}
      <BottomDrawer
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTargetId(null)}
        title={historyTarget ? `Payment History — ${historyTarget.name}` : ""}
        subtitle="All recorded subscription receipts for this shop"
      >
        {historyTarget && (
          <div className="space-y-3">
            {historyTarget.payments.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                No payment receipts recorded yet.
              </p>
            ) : (
              historyTarget.payments.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-[#0E111B] border border-[#2B324B] flex items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-emerald-300">
                        {formatMMK(p.amount)}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#171B2B] text-slate-300 border border-[#2C334D]">
                        {p.paymentMethod}
                      </span>
                      {p.monthsAdded > 0 && (
                        <span className="text-[11px] text-sky-300">
                          +{p.monthsAdded} mo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      Date: <span className="font-mono">{p.paidDate}</span>
                      {p.note ? ` • ${p.note}` : ""}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await deleteSubscriptionPaymentAction(p.id);
                        if (res?.error) toast.error(res.error);
                        else toast.success("Payment entry removed");
                      })
                    }
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/15"
                    title="Delete entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </BottomDrawer>

      {/* Create User Drawer */}
      <BottomDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Shop User Account"
        subtitle="Set login credentials, subscription fee, and expiry date"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Shop / Owner Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rose Beauty"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Login Username
              </label>
              <input
                type="text"
                required
                placeholder="rosebeauty"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowCreatePw((v) => !v)}
                className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1"
              >
                {showCreatePw ? (
                  <EyeOff className="w-3 h-3" />
                ) : (
                  <Eye className="w-3 h-3" />
                )}
                <span>{showCreatePw ? "Hide" : "Show"}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type={showCreatePw ? "text" : "password"}
                required
                minLength={4}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
              />
              <input
                type={showCreatePw ? "text" : "password"}
                required
                minLength={4}
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Monthly Fee (MMK)
              </label>
              <input
                type="number"
                min={0}
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Paid Amount (MMK)
              </label>
              <input
                type="number"
                min={0}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Subscription Expiry Date (Optional)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSubscriptionEndsAt(addMonthsISO(todayISO, 1))
                  }
                  className="px-2 py-0.5 rounded-lg bg-[#171B2B] hover:bg-[#232940] text-[11px] font-semibold text-emerald-300 border border-[#2C334D]"
                >
                  +1 Month
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSubscriptionEndsAt(addMonthsISO(todayISO, 12))
                  }
                  className="px-2 py-0.5 rounded-lg bg-[#171B2B] hover:bg-[#232940] text-[11px] font-semibold text-sky-300 border border-[#2C334D]"
                >
                  +1 Year
                </button>
              </div>
            </div>
            <input
              type="date"
              value={subscriptionEndsAt}
              onChange={(e) => setSubscriptionEndsAt(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
            />
          </div>

          <input
            type="text"
            placeholder="Billing note (optional)"
            value={billingNote}
            onChange={(e) => setBillingNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-linear-to-r from-rose-600 to-pink-600 text-white font-semibold rounded-2xl"
          >
            Create User Account
          </button>
        </form>
      </BottomDrawer>

      {/* Admin Profile Drawer */}
      <BottomDrawer
        open={profileOpen}
        onClose={() => {
          setProfileOpen(false);
          setAdminNewPw("");
          setAdminConfirmPw("");
          setShowAdminPw(false);
        }}
        title="Admin Account Profile"
        subtitle="Update display name, login username, or change password"
      >
        <form onSubmit={handleSaveOwnProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              required
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Username
            </label>
            <input
              type="text"
              required
              value={adminUsername}
              onChange={(e) => setAdminUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
            />
          </div>

          <div className="pt-2 border-t border-[#262C42] space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Change Password (Optional)
              </label>
              <button
                type="button"
                onClick={() => setShowAdminPw((v) => !v)}
                className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1"
              >
                {showAdminPw ? (
                  <EyeOff className="w-3 h-3" />
                ) : (
                  <Eye className="w-3 h-3" />
                )}
                <span>{showAdminPw ? "Hide" : "Show"}</span>
              </button>
            </div>

            <input
              type={showAdminPw ? "text" : "password"}
              minLength={4}
              placeholder="New password (leave blank to keep current)"
              value={adminNewPw}
              onChange={(e) => setAdminNewPw(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
            />

            {adminNewPw.length > 0 && (
              <input
                type={showAdminPw ? "text" : "password"}
                required
                minLength={4}
                placeholder="Confirm new password"
                value={adminConfirmPw}
                onChange={(e) => setAdminConfirmPw(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
              />
            )}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-linear-to-r from-rose-600 to-pink-600 text-white font-semibold rounded-2xl"
          >
            Update Profile
          </button>
        </form>
      </BottomDrawer>

      {/* Reset User Password Drawer */}
      <BottomDrawer
        open={Boolean(pwTarget)}
        onClose={() => setPwTarget(null)}
        title={pwTarget ? `Reset Password — @${pwTarget.username}` : ""}
      >
        <form onSubmit={handleResetPw} className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowResetPw((v) => !v)}
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
            >
              {showResetPw ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>{showResetPw ? "Hide" : "Show"}</span>
            </button>
          </div>
          <input
            type={showResetPw ? "text" : "password"}
            required
            minLength={4}
            placeholder="New password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <input
            type={showResetPw ? "text" : "password"}
            required
            minLength={4}
            placeholder="Confirm new password"
            value={confirmNewPw}
            onChange={(e) => setConfirmNewPw(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-2xl"
          >
            Save New Password
          </button>
        </form>
      </BottomDrawer>

      {/* User Billing Settings Drawer */}
      <BottomDrawer
        open={Boolean(billTarget)}
        onClose={() => setBillTarget(null)}
        title={billTarget ? `Billing Settings — ${billTarget.name}` : ""}
      >
        <form onSubmit={handleSaveBilling} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Monthly Fee (MMK)
              </label>
              <input
                type="number"
                min={0}
                value={billFee}
                onChange={(e) => setBillFee(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Total Paid (MMK)
              </label>
              <input
                type="number"
                min={0}
                value={billPaid}
                onChange={(e) => setBillPaid(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Subscription Expiry Date
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const base =
                      billExpiry && billExpiry > todayISO
                        ? billExpiry
                        : todayISO;
                    setBillExpiry(addMonthsISO(base, 1));
                  }}
                  className="px-2 py-0.5 rounded-lg bg-[#171B2B] hover:bg-[#232940] text-[11px] font-semibold text-emerald-300 border border-[#2C334D]"
                >
                  +1 Month
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const base =
                      billExpiry && billExpiry > todayISO
                        ? billExpiry
                        : todayISO;
                    setBillExpiry(addMonthsISO(base, 12));
                  }}
                  className="px-2 py-0.5 rounded-lg bg-[#171B2B] hover:bg-[#232940] text-[11px] font-semibold text-sky-300 border border-[#2C334D]"
                >
                  +1 Year
                </button>
                {billExpiry && (
                  <button
                    type="button"
                    onClick={() => setBillExpiry("")}
                    className="px-2 py-0.5 rounded-lg bg-[#171B2B] hover:bg-rose-500/20 text-[11px] text-slate-400 hover:text-rose-300 border border-[#2C334D]"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <input
              type="date"
              value={billExpiry}
              onChange={(e) => setBillExpiry(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
            />
          </div>

          <input
            type="text"
            placeholder="Billing note"
            value={billNote}
            onChange={(e) => setBillNote(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
          />
          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-2xl"
          >
            Save Billing Settings
          </button>
        </form>
      </BottomDrawer>

      {/* Permanent Delete User Drawer */}
      <BottomDrawer
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget ? `Delete Account — @${deleteTarget.username}` : ""}
        subtitle="This permanently removes the user and all of their shop records"
      >
        {deleteTarget && (
          <form onSubmit={handlePermanentDelete} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-rose-300">Irreversible Action</p>
                <p className="mt-0.5">
                  Type{" "}
                  <span className="font-mono font-bold text-white">
                    {deleteTarget.username}
                  </span>{" "}
                  below to permanently delete{" "}
                  <strong>{deleteTarget.name}</strong> (
                  {deleteTarget.productCount} products,{" "}
                  {deleteTarget.orderCount} orders).
                </p>
              </div>
            </div>

            <input
              type="text"
              required
              placeholder={`Type "${deleteTarget.username}" to confirm`}
              value={confirmDeleteUsername}
              onChange={(e) => setConfirmDeleteUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
            />

            <button
              type="submit"
              disabled={
                isPending ||
                confirmDeleteUsername.trim().replace(/^@/, "") !==
                  deleteTarget.username
              }
              className="w-full py-3 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-semibold rounded-2xl"
            >
              Permanently Delete Account
            </button>
          </form>
        )}
      </BottomDrawer>
    </div>
  );
}
