"use client";

import { useState, useTransition } from "react";
import {
    createUserAction,
    updateOwnProfileAction,
    toggleUserActiveAction,
    resetUserPasswordAction,
    updateUserBillingAction,
} from "@/actions/admin.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import { formatMMK } from "@/lib/constants";
import {
    UserPlus,
    KeyRound,
    Power,
    UserCog,
    Loader2,
    Users,
    CheckCircle2,
    Wallet,
    Eye,
    EyeOff,
    Coins,
} from "lucide-react";

type UserItem = {
    id: string;
    name: string;
    username: string;
    role: "ADMIN" | "USER";
    isActive: boolean;
    monthlyFee: number;
    paidAmount: number;
    billingNote: string | null;
};

export default function UserManagementClient({
    users,
    currentUserId,
}: {
    users: UserItem[];
    currentUserId: string;
}) {
    const me = users.find((u) => u.id === currentUserId);
    const customerUsers = users.filter((u) => u.role === "USER");

    const [name, setName] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [monthlyFee, setMonthlyFee] = useState("0");
    const [paidAmount, setPaidAmount] = useState("0");
    const [billingNote, setBillingNote] = useState("");
    const [showCreatePw, setShowCreatePw] = useState(false);
    const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
    const [isPending, startTransition] = useTransition();

    // Billing Drawer
    const [billingTarget, setBillingTarget] = useState<UserItem | null>(null);
    const [editFee, setEditFee] = useState("0");
    const [editPaid, setEditPaid] = useState("0");
    const [editBillingNote, setEditBillingNote] = useState("");

    // Password Drawer
    const [pwTarget, setPwTarget] = useState<UserItem | null>(null);
    const [newPassword, setNewPassword] = useState("");
    const [confirmNewPassword, setConfirmNewPassword] = useState("");
    const [showResetPw, setShowResetPw] = useState(false);
    const [resetError, setResetError] = useState<string | null>(null);

    // Admin Profile Drawer
    const [profileOpen, setProfileOpen] = useState(false);
    const [myName, setMyName] = useState(me?.name ?? "");
    const [myUsername, setMyUsername] = useState(me?.username ?? "");

    const totalCollected = customerUsers.reduce((s, u) => s + u.paidAmount, 0);
    const totalDue = customerUsers.reduce(
        (s, u) => s + Math.max(0, u.monthlyFee - u.paidAmount),
        0
    );

    const createMismatch =
        confirmPassword.length > 0 && password.trim() !== confirmPassword.trim();
    const resetMismatch =
        confirmNewPassword.length > 0 &&
        newPassword.trim() !== confirmNewPassword.trim();

    function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        setMsg(null);
        if (password.trim() !== confirmPassword.trim()) {
            setMsg({ type: "err", text: "Passwords do not match" });
            return;
        }
        startTransition(async () => {
            const res = await createUserAction({
                name,
                username,
                password,
                confirmPassword,
                monthlyFee: Number(monthlyFee || 0),
                paidAmount: Number(paidAmount || 0),
                billingNote,
            });
            if (res?.error) {
                setMsg({ type: "err", text: res.error });
            } else {
                setName("");
                setUsername("");
                setPassword("");
                setConfirmPassword("");
                setMonthlyFee("0");
                setPaidAmount("0");
                setBillingNote("");
                setMsg({ type: "ok", text: "User account created" });
            }
        });
    }

    function handleSaveBilling(e: React.FormEvent) {
        e.preventDefault();
        if (!billingTarget) return;
        startTransition(async () => {
            const res = await updateUserBillingAction(billingTarget.id, {
                monthlyFee: Number(editFee || 0),
                paidAmount: Number(editPaid || 0),
                billingNote: editBillingNote,
            });
            if (res?.error) {
                setMsg({ type: "err", text: res.error });
            } else {
                setMsg({ type: "ok", text: `Billing updated for ${billingTarget.name}` });
                setBillingTarget(null);
            }
        });
    }

    function handleSavePassword(e: React.FormEvent) {
        e.preventDefault();
        if (!pwTarget) return;
        setResetError(null);
        if (newPassword.trim() !== confirmNewPassword.trim()) {
            setResetError("Passwords do not match");
            return;
        }
        startTransition(async () => {
            const res = await resetUserPasswordAction(
                pwTarget.id,
                newPassword,
                confirmNewPassword
            );
            if (res?.error) {
                setResetError(res.error);
            } else {
                setMsg({ type: "ok", text: `Password updated for ${pwTarget.name}` });
                setPwTarget(null);
                setNewPassword("");
                setConfirmNewPassword("");
            }
        });
    }

    function handleSaveProfile(e: React.FormEvent) {
        e.preventDefault();
        startTransition(async () => {
            const res = await updateOwnProfileAction({ name: myName, username: myUsername });
            if (res?.error) {
                setMsg({ type: "err", text: res.error });
            } else {
                setMsg({ type: "ok", text: "Admin profile updated" });
                setProfileOpen(false);
            }
        });
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-white">
                        Users &amp; Payment Status
                    </h1>
                    <p className="text-sm text-slate-400 mt-0.5">
                        Create user accounts and track amount received vs remaining balance
                    </p>
                </div>
                {me && (
                    <button
                        type="button"
                        onClick={() => {
                            setMyName(me.name);
                            setMyUsername(me.username);
                            setProfileOpen(true);
                        }}
                        className="px-4 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-slate-100 border border-[#2E3654] rounded-2xl inline-flex items-center gap-2 self-start sm:self-auto"
                    >
                        <UserCog className="w-4 h-4 text-rose-400" />
                        <span>Edit Admin Profile</span>
                    </button>
                )}
            </div>

            {/* Billing Summary */}
            <div className="grid grid-cols-3 gap-3.5 animate-fade-up delay-75">
                <div className="bg-[#171B2B] border border-[#2C334D] rounded-2xl p-4 flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#282F47] text-slate-300 hidden sm:block">
                        <Users className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs text-slate-400">User Accounts</p>
                        <p className="text-xl font-bold text-white mt-0.5">
                            {customerUsers.length}
                        </p>
                    </div>
                </div>

                <div className="bg-[#171B2B] border border-emerald-500/35 rounded-2xl p-4 flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 hidden sm:block">
                        <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs text-slate-400">Received</p>
                        <p className="font-mono text-base sm:text-lg font-bold text-emerald-400 mt-0.5">
                            {formatMMK(totalCollected)}
                        </p>
                    </div>
                </div>

                <div className="bg-[#171B2B] border border-amber-500/35 rounded-2xl p-4 flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 hidden sm:block">
                        <Wallet className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-xs text-slate-400">Remaining Due</p>
                        <p className="font-mono text-base sm:text-lg font-bold text-amber-300 mt-0.5">
                            {formatMMK(totalDue)}
                        </p>
                    </div>
                </div>
            </div>

            {/* Create User Form */}
            <form
                onSubmit={handleCreate}
                autoComplete="off"
                className="bg-[#171B2B] border border-[#2E3652] rounded-3xl p-5 sm:p-6 space-y-4 animate-fade-up delay-150"
            >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#252B42]">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/35">
                            <UserPlus className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="font-bold text-base text-white">Create User Account</h2>
                            <p className="text-xs text-slate-400">
                                Set login credentials and optional fee / received amount
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowCreatePw((v) => !v)}
                        className="text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F121D] border border-[#2B324B]"
                    >
                        {showCreatePw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{showCreatePw ? "Hide" : "Show"}</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <input
                        type="text"
                        required
                        placeholder="User / Shop Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                    />
                    <input
                        type="text"
                        required
                        autoCapitalize="none"
                        placeholder="Username / Phone"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                    />
                    <input
                        type={showCreatePw ? "text" : "password"}
                        required
                        minLength={4}
                        autoComplete="new-password"
                        placeholder="Password (min 4 chars)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                    />
                    <input
                        type={showCreatePw ? "text" : "password"}
                        required
                        minLength={4}
                        autoComplete="new-password"
                        placeholder="Confirm Password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className={`px-3.5 py-2.5 bg-[#0E111B] border rounded-2xl text-sm text-slate-100 focus:outline-none ${createMismatch ? "border-rose-500" : "border-[#2B324B] focus:border-rose-500"
                            }`}
                    />
                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                            Total / Monthly Fee (MMK)
                        </label>
                        <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={monthlyFee}
                            onChange={(e) => setMonthlyFee(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                            Paid Amount Received (MMK)
                        </label>
                        <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={paidAmount}
                            onChange={(e) => setPaidAmount(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                        />
                    </div>
                </div>

                <input
                    type="text"
                    placeholder="Payment note (optional, e.g. Paid via KPay)"
                    value={billingNote}
                    onChange={(e) => setBillingNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                />

                {createMismatch && (
                    <p className="text-xs font-medium text-rose-400">Passwords do not match</p>
                )}

                {msg && (
                    <div
                        className={`text-sm font-medium px-4 py-3 rounded-2xl ${msg.type === "ok"
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
                                : "bg-rose-500/15 text-rose-300 border border-rose-500/40"
                            }`}
                    >
                        {msg.text}
                    </div>
                )}

                <button
                    type="submit"
                    disabled={isPending || createMismatch}
                    className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white text-sm font-semibold rounded-2xl inline-flex items-center gap-2"
                >
                    {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Create User Account</span>
                </button>
            </form>

            {/* Users List */}
            <div className="space-y-3 animate-fade-up delay-225">
                {users.map((u) => {
                    const due = Math.max(0, u.monthlyFee - u.paidAmount);
                    const isPaid = u.monthlyFee > 0 && due === 0;

                    return (
                        <div
                            key={u.id}
                            className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all"
                        >
                            <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-white">{u.name}</span>
                                    <span className="font-mono text-xs text-slate-400">
                                        @{u.username}
                                    </span>
                                    <span
                                        className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${u.role === "ADMIN"
                                                ? "bg-rose-500/15 text-rose-300 border-rose-500/35"
                                                : "bg-indigo-500/15 text-indigo-300 border-indigo-500/35"
                                            }`}
                                    >
                                        {u.role}
                                    </span>
                                    <span
                                        className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${u.isActive
                                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                                                : "bg-rose-500/15 text-rose-300 border-rose-500/35"
                                            }`}
                                    >
                                        {u.isActive ? "Active" : "Disabled"}
                                    </span>
                                </div>

                                {u.role === "USER" && (
                                    <div className="flex flex-wrap items-center gap-3 text-xs">
                                        <span className="text-slate-400">
                                            Amount:{" "}
                                            <strong className="font-mono text-slate-200">
                                                {formatMMK(u.monthlyFee)}
                                            </strong>
                                        </span>
                                        <span className="text-emerald-300">
                                            Paid:{" "}
                                            <strong className="font-mono">
                                                {formatMMK(u.paidAmount)}
                                            </strong>
                                        </span>
                                        <span
                                            className={`font-mono font-bold ${due > 0 ? "text-amber-300" : "text-emerald-400"
                                                }`}
                                        >
                                            {due > 0 ? `Due: ${formatMMK(due)}` : isPaid ? "Paid" : "0 Due"}
                                        </span>
                                        {u.billingNote && (
                                            <span className="text-slate-500">• {u.billingNote}</span>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 self-end lg:self-auto">
                                {u.role === "USER" && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setBillingTarget(u);
                                            setEditFee(String(u.monthlyFee));
                                            setEditPaid(String(u.paidAmount));
                                            setEditBillingNote(u.billingNote ?? "");
                                        }}
                                        className="px-3.5 py-2 text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 rounded-xl inline-flex items-center gap-1.5"
                                    >
                                        <Coins className="w-3.5 h-3.5" />
                                        <span>Amount / Paid</span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => {
                                        setPwTarget(u);
                                        setNewPassword("");
                                        setConfirmNewPassword("");
                                        setResetError(null);
                                    }}
                                    className="px-3.5 py-2 text-xs font-semibold bg-[#0F121D] hover:bg-[#232940] text-slate-200 border border-[#2C334D] rounded-xl inline-flex items-center gap-1.5"
                                >
                                    <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Password</span>
                                </button>

                                {u.id !== currentUserId && (
                                    <button
                                        type="button"
                                        disabled={isPending}
                                        onClick={() =>
                                            startTransition(async () => {
                                                await toggleUserActiveAction(u.id);
                                            })
                                        }
                                        className={`px-3.5 py-2 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 ${u.isActive
                                                ? "bg-rose-500/15 text-rose-300 border-rose-500/35"
                                                : "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                                            }`}
                                    >
                                        <Power className="w-3.5 h-3.5" />
                                        <span>{u.isActive ? "Disable" : "Enable"}</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Billing Drawer */}
            <BottomDrawer
                open={Boolean(billingTarget)}
                onClose={() => setBillingTarget(null)}
                title={billingTarget ? `Amount & Payment — ${billingTarget.name}` : ""}
                subtitle="Update total amount, amount received, and remaining balance"
            >
                <form onSubmit={handleSaveBilling} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                                Total Amount (MMK)
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={editFee}
                                onChange={(e) => setEditFee(e.target.value)}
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
                                value={editPaid}
                                onChange={(e) => setEditPaid(e.target.value)}
                                className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl font-mono text-sm text-slate-100"
                            />
                        </div>
                    </div>

                    <div className="px-4 py-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] flex items-center justify-between text-xs">
                        <span className="text-slate-400">Remaining Balance</span>
                        <span className="font-mono font-bold text-sm text-amber-300">
                            {formatMMK(
                                Math.max(0, (Number(editFee) || 0) - (Number(editPaid) || 0))
                            )}
                        </span>
                    </div>

                    <input
                        type="text"
                        placeholder="Note (optional)"
                        value={editBillingNote}
                        onChange={(e) => setEditBillingNote(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
                    />

                    <button
                        type="submit"
                        disabled={isPending}
                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-2xl"
                    >
                        Save Billing
                    </button>
                </form>
            </BottomDrawer>

            {/* Password Drawer */}
            <BottomDrawer
                open={Boolean(pwTarget)}
                onClose={() => setPwTarget(null)}
                title={pwTarget ? `Reset Password — ${pwTarget.name}` : ""}
            >
                <form onSubmit={handleSavePassword} className="space-y-4">
                    <input
                        type={showResetPw ? "text" : "password"}
                        required
                        minLength={4}
                        placeholder="New password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-3.5 py-3 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
                    />
                    <input
                        type={showResetPw ? "text" : "password"}
                        required
                        minLength={4}
                        placeholder="Confirm new password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="w-full px-3.5 py-3 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
                    />
                    {resetMismatch && (
                        <p className="text-xs text-rose-400">Passwords do not match</p>
                    )}
                    {resetError && (
                        <p className="text-xs text-rose-400">{resetError}</p>
                    )}
                    <button
                        type="submit"
                        disabled={isPending || resetMismatch}
                        className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 text-white font-semibold rounded-2xl"
                    >
                        Save Password
                    </button>
                </form>
            </BottomDrawer>

            {/* Profile Drawer */}
            <BottomDrawer
                open={profileOpen}
                onClose={() => setProfileOpen(false)}
                title="Edit Admin Profile"
            >
                <form onSubmit={handleSaveProfile} className="space-y-4">
                    <input
                        type="text"
                        required
                        value={myName}
                        onChange={(e) => setMyName(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100"
                    />
                    <input
                        type="text"
                        required
                        value={myUsername}
                        onChange={(e) => setMyUsername(e.target.value)}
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
        </div>
    );
}