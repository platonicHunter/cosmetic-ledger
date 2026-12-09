"use client";

import { useState, useTransition } from "react";
import {
  createUserAction,
  updateOwnProfileAction,
  toggleUserActiveAction,
  resetUserPasswordAction,
} from "@/actions/admin.actions";
import BottomDrawer from "@/components/shared/BottomDrawer";
import {
  UserPlus,
  KeyRound,
  Power,
  UserCog,
  Loader2,
  Users,
  CheckCircle2,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";

type UserItem = {
  id: string;
  name: string;
  username: string;
  role: "ADMIN" | "USER";
  isActive: boolean;
};

export default function UserManagementClient({
  users,
  currentUserId,
}: {
  users: UserItem[];
  currentUserId: string;
}) {
  const me = users.find((u) => u.id === currentUserId);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCreatePw, setShowCreatePw] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const [pwTarget, setPwTarget] = useState<UserItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showResetPw, setShowResetPw] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const [profileOpen, setProfileOpen] = useState(false);
  const [myName, setMyName] = useState(me?.name ?? "");
  const [myUsername, setMyUsername] = useState(me?.username ?? "");

  const activeCount = users.filter((u) => u.isActive).length;
  const userRoleCount = users.filter((u) => u.role === "USER").length;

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
      });
      if (res?.error) {
        setMsg({ type: "err", text: res.error });
      } else {
        setName("");
        setUsername("");
        setPassword("");
        setConfirmPassword("");
        setMsg({ type: "ok", text: "User account created successfully" });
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
        setMsg({ type: "ok", text: "Admin profile updated successfully" });
        setProfileOpen(false);
      }
    });
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            User Management
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Provision and manage isolated user accounts for customers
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
            className="px-4 py-2.5 text-xs font-semibold bg-[#171B2B] hover:bg-[#1F253B] text-slate-100 border border-[#2E3654] hover:border-rose-500/60 rounded-2xl shadow-sm inline-flex items-center gap-2 transition-all self-start sm:self-auto"
          >
            <UserCog className="w-4 h-4 text-rose-400" />
            <span>Edit Admin Profile</span>
          </button>
        )}
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-3 gap-3.5 animate-fade-up delay-75">
        <div className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-[#3E486B] transition-all rounded-2xl p-4 flex items-center gap-3.5 shadow-md">
          <div className="p-2.5 rounded-xl bg-[#0F121D] border border-[#282F47] text-slate-300 hidden sm:block">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">Total Accounts</p>
            <p className="text-xl font-bold text-white mt-0.5">{users.length}</p>
          </div>
        </div>

        <div className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-emerald-500/50 transition-all rounded-2xl p-4 flex items-center gap-3.5 shadow-md">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 hidden sm:block">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">Active</p>
            <p className="text-xl font-bold text-emerald-400 mt-0.5">{activeCount}</p>
          </div>
        </div>

        <div className="bg-[#171B2B] hover:bg-[#1C2134] border border-[#2C334D] hover:border-rose-500/50 transition-all rounded-2xl p-4 flex items-center gap-3.5 shadow-md">
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400 hidden sm:block">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">Customer Users</p>
            <p className="text-xl font-bold text-rose-300 mt-0.5">{userRoleCount}</p>
          </div>
        </div>
      </div>

      {/* Create New User Card */}
      <form
        onSubmit={handleCreate}
        autoComplete="off"
        className="bg-[#171B2B] border border-[#2E3652] hover:border-[#3D476B] transition-colors rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.6)] space-y-4 animate-fade-up delay-150"
      >
        <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#252B42]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/35">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-base text-white">
                Create New User Account
              </h2>
              <p className="text-xs text-slate-400">
                New accounts are assigned the USER role with private data isolation
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCreatePw((v) => !v)}
            className="text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F121D] hover:bg-[#22283E] border border-[#2B324B] hover:border-[#3E486B] transition-colors"
          >
            {showCreatePw ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-rose-400" />
                <span>Hide</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-slate-400" />
                <span>Show</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <input
            type="text"
            required
            autoComplete="off"
            placeholder="Full Name (e.g. Jane Doe)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] hover:border-[#3E486B] rounded-2xl text-sm sm:text-base text-slate-100 placeholder:text-slate-500 focus:bg-[#121624] focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 transition-all"
          />
          <input
            type="text"
            required
            autoCapitalize="none"
            autoComplete="off"
            placeholder="Username / Phone"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] hover:border-[#3E486B] rounded-2xl text-sm sm:text-base text-slate-100 placeholder:text-slate-500 focus:bg-[#121624] focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 transition-all"
          />
          <input
            type={showCreatePw ? "text" : "password"}
            required
            minLength={4}
            autoComplete="new-password"
            placeholder="Password (min 4 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] hover:border-[#3E486B] rounded-2xl text-sm sm:text-base text-slate-100 placeholder:text-slate-500 focus:bg-[#121624] focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 transition-all"
          />
          <input
            type={showCreatePw ? "text" : "password"}
            required
            minLength={4}
            autoComplete="new-password"
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={`px-3.5 py-2.5 bg-[#0E111B] border rounded-2xl text-sm sm:text-base text-slate-100 placeholder:text-slate-500 focus:bg-[#121624] focus:outline-none focus:ring-4 transition-all ${
              createMismatch
                ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-[#2B324B] hover:border-[#3E486B] focus:border-rose-500 focus:ring-rose-500/15"
            }`}
          />
        </div>

        {createMismatch && (
          <p className="text-xs font-medium text-rose-400">
            Passwords do not match
          </p>
        )}

        {msg && (
          <div
            className={`text-sm font-medium px-4 py-3 rounded-2xl animate-fade-in ${
              msg.type === "ok"
                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
                : "bg-rose-500/15 text-rose-300 border border-rose-500/40 animate-shake"
            }`}
          >
            {msg.text}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending || createMismatch}
          className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white text-sm font-semibold rounded-2xl border border-rose-400/30 shadow-lg shadow-rose-950/50 inline-flex items-center gap-2 transition-all duration-200 active:scale-[0.99]"
        >
          {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Create User Account</span>
        </button>
      </form>

      {/* Account Cards List */}
      <div className="space-y-3 animate-fade-up delay-225">
        {users.map((u) => {
          const initials = u.name.slice(0, 2).toUpperCase();
          return (
            <div
              key={u.id}
              className="group bg-[#171B2B] hover:bg-[#1D2236] border border-[#2C334D] hover:border-rose-500/55 rounded-3xl p-4 sm:p-5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.5)] hover:shadow-[0_12px_30px_-8px_rgba(244,63,94,0.18)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-200"
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl font-bold text-sm border shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                    u.role === "ADMIN"
                      ? "bg-gradient-to-br from-rose-500 to-indigo-700 text-white border-rose-400/35"
                      : "bg-[#0F121D] text-slate-200 border-[#2B324B] group-hover:border-slate-500"
                  }`}
                >
                  {initials}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-100 group-hover:text-white">
                      {u.name}
                    </span>
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                        u.role === "ADMIN"
                          ? "bg-rose-500/15 text-rose-300 border-rose-500/35"
                          : "bg-indigo-500/15 text-indigo-300 border-indigo-500/35"
                      }`}
                    >
                      {u.role}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                        u.isActive
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                          : "bg-rose-500/15 text-rose-300 border-rose-500/35"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          u.isActive ? "bg-emerald-400" : "bg-rose-400"
                        }`}
                      />
                      {u.isActive ? "Active" : "Disabled"}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-slate-400 mt-1">
                    @{u.username}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 self-end sm:self-auto">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setPwTarget(u);
                    setNewPassword("");
                    setConfirmNewPassword("");
                    setResetError(null);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#0F121D] hover:bg-[#262D46] text-slate-200 hover:text-white border border-[#2C334D] hover:border-slate-400 rounded-xl inline-flex items-center gap-1.5 transition-all"
                >
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                  <span>Reset Password</span>
                </button>

                {u.id !== currentUserId && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await toggleUserActiveAction(u.id);
                        if (res?.error) setMsg({ type: "err", text: res.error });
                      })
                    }
                    className={`px-3.5 py-2 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 transition-all ${
                      u.isActive
                        ? "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/35 hover:border-rose-400"
                        : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35 hover:border-emerald-400"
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

      {/* Password Reset Drawer */}
      <BottomDrawer
        open={Boolean(pwTarget)}
        onClose={() => setPwTarget(null)}
        title={pwTarget ? `Reset Password — ${pwTarget.name}` : ""}
        subtitle="Enter and confirm the new password (minimum 4 characters)"
      >
        <form onSubmit={handleSavePassword} autoComplete="off" className="space-y-4">
          <div className="relative">
            <input
              type={showResetPw ? "text" : "password"}
              required
              minLength={4}
              autoComplete="new-password"
              placeholder="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full pl-3.5 pr-10 py-3 bg-[#0E111B] border border-[#2B324B] hover:border-[#3E486B] rounded-2xl text-base text-slate-100 placeholder:text-slate-500 focus:bg-[#121624] focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15"
            />
            <button
              type="button"
              onClick={() => setShowResetPw((v) => !v)}
              className="absolute right-3 top-3 p-1 text-slate-400 hover:text-white"
            >
              {showResetPw ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          <input
            type={showResetPw ? "text" : "password"}
            required
            minLength={4}
            autoComplete="new-password"
            placeholder="Confirm new password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            className={`w-full px-3.5 py-3 bg-[#0E111B] border rounded-2xl text-base text-slate-100 placeholder:text-slate-500 focus:bg-[#121624] focus:outline-none focus:ring-4 ${
              resetMismatch
                ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-[#2B324B] hover:border-[#3E486B] focus:border-rose-500 focus:ring-rose-500/15"
            }`}
          />

          {resetMismatch && (
            <p className="text-xs font-medium text-rose-400">
              Passwords do not match
            </p>
          )}

          {resetError && (
            <p className="text-xs font-medium text-rose-300 bg-rose-500/15 border border-rose-500/40 rounded-xl px-3 py-2">
              {resetError}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending || resetMismatch}
            className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white font-semibold rounded-2xl border border-rose-400/30 transition-all"
          >
            Save Password
          </button>
        </form>
      </BottomDrawer>

      {/* Admin Profile Edit Drawer */}
      <BottomDrawer
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Edit Admin Profile"
        subtitle="Update your administrator display name and login username"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              required
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] hover:border-[#3E486B] rounded-2xl text-base text-slate-100 focus:bg-[#121624] focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Login Username
            </label>
            <input
              type="text"
              required
              autoCapitalize="none"
              value={myUsername}
              onChange={(e) => setMyUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0E111B] border border-[#2B324B] hover:border-[#3E486B] rounded-2xl text-base text-slate-100 focus:bg-[#121624] focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-semibold rounded-2xl border border-rose-400/30 transition-all"
          >
            Save Changes
          </button>
        </form>
      </BottomDrawer>
    </div>
  );
}