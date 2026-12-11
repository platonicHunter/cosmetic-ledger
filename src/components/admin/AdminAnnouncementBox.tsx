"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  saveAnnouncementAction,
  disableAnnouncementAction,
} from "@/actions/announcement.actions";
import {
  Megaphone,
  Send,
  EyeOff,
  Loader2,
  Sparkles,
  Store,
  Users,
} from "lucide-react";

type ShopOption = {
  id: string;
  name: string;
  username: string;
};

type ActiveMessageRow = {
  id: string;
  targetUserId: string | null;
  targetShopName: string;
  message: string;
  type: string;
};

const QUICK_PRESETS = [
  {
    label: "မင်္ဂလာနံနက်ခင်းပါ",
    type: "GREETING" as const,
    text: "🌸 မင်္ဂလာနံနက်ခင်းပါ — ဒီနေ့လည်း အရောင်းအဝယ်များ အထူးကောင်းမွန် အောင်မြင်ကြပါစေခင်ဗျာ။",
  },
  {
    label: "System Update",
    type: "INFO" as const,
    text: "✨ စနစ်အသစ် ထည့်သွင်းပြီးပါပြီ။ အခက်အခဲရှိပါက Admin သို့ ဆက်သွယ်နိုင်ပါသည်။",
  },
  {
    label: "လစဉ်ကြေး သတိပေးစာ",
    type: "WARNING" as const,
    text: "📢 လစဉ်ကြေး ပေးသွင်းရန် ရက်နီးကပ်လာပါပြီ — အကောင့်သက်တမ်း ဆက်တိုးရန် Admin သို့ ဆက်သွယ်ပေးပါခင်ဗျာ။",
  },
];

export default function AdminAnnouncementBox({
  shops,
  activeAnnouncements,
}: {
  shops: ShopOption[];
  activeAnnouncements: ActiveMessageRow[];
}) {
  const [targetUserId, setTargetUserId] = useState("ALL");
  const [message, setMessage] = useState("");
  const [type, setType] = useState<"GREETING" | "INFO" | "WARNING">("GREETING");
  const [isPending, startTransition] = useTransition();

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveAnnouncementAction({
        targetUserId,
        message,
        type,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        setMessage("");
        toast.success(
          targetUserId === "ALL"
            ? "ဆိုင်အားလုံးထံ စာပေးပို့ပြီးပါပြီ"
            : "ရွေးချယ်ထားသော ဆိုင်ထံ စာပေးပို့ပြီးပါပြီ"
        );
      }
    });
  }

  function handleHide(id: string) {
    startTransition(async () => {
      const res = await disableAnnouncementAction(id);
      if (res?.error) toast.error(res.error);
      else toast.success("အသိပေးစာ ပိတ်လိုက်ပါပြီ");
    });
  }

  return (
    <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#252B42]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400">
            <Megaphone className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-base text-white">
              Shop Announcements &amp; Direct Messages
            </h2>
            <p className="text-xs text-slate-400">
              ဆိုင်အားလုံး (Broadcast) သို့မဟုတ် သီးသန့် ဆိုင်တစ်ဆိုင်ချင်းစီထံ စာပို့နိုင်ပါသည်
            </p>
          </div>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-400 inline-flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-rose-400" />
          Quick Fill:
        </span>
        {QUICK_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setMessage(preset.text);
              setType(preset.type);
            }}
            className="px-3 py-1 rounded-full text-xs font-medium bg-[#0E111B] hover:bg-[#232940] text-slate-200 border border-[#2B324B] transition-colors"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSend} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Recipient Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              ပေးပို့မည့် ဆိုင်ရွေးချယ်ရန် (Recipient)
            </label>
            <select
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="w-full h-10 px-3 rounded-2xl bg-[#0E111B] border border-[#2B324B] text-sm text-slate-100"
            >
              <option value="ALL">📢 ဆိုင်အားလုံး (All Active Shops)</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  🏪 {s.name} (@{s.username})
                </option>
              ))}
            </select>
          </div>

          {/* Message Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              အမျိုးအစား (Style)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "GREETING", label: "🌸 Greeting" },
                  { id: "INFO", label: "ℹ️ Info" },
                  { id: "WARNING", label: "⚠️ Alert" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={`h-10 px-2 rounded-2xl text-xs font-semibold border transition-all ${
                    type === t.id
                      ? "bg-rose-500/20 text-rose-200 border-rose-500/45"
                      : "bg-[#0E111B] text-slate-400 border-[#2B324B] hover:text-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <textarea
          rows={2}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="ဥပမာ - မင်္ဂလာနံနက်ခင်းပါ — ဒီနေ့လည်း အရောင်းအဝယ်များ ကောင်းမွန်ကြပါစေ..."
          className="w-full p-3.5 bg-[#0E111B] border border-[#2B324B] rounded-2xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
        />

        <button
          type="submit"
          disabled={isPending}
          className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold rounded-2xl inline-flex items-center gap-2 transition-all"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          <span>
            {targetUserId === "ALL"
              ? "ဆိုင်အားလုံးထံ ပို့မည်"
              : "ရွေးထားသော ဆိုင်ထံ ပို့မည်"}
          </span>
        </button>
      </form>

      {/* Currently Live Messages */}
      {activeAnnouncements.length > 0 && (
        <div className="pt-4 border-t border-[#252B42] space-y-2">
          <p className="text-xs font-semibold text-slate-300">
            လက်ရှိ ပြသနေသော စာများ ({activeAnnouncements.length})
          </p>
          {activeAnnouncements.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-2xl bg-[#0E111B] border border-[#252B42] flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/35">
                  {item.targetUserId ? (
                    <>
                      <Store className="w-3 h-3" /> {item.targetShopName}
                    </>
                  ) : (
                    <>
                      <Users className="w-3 h-3" /> All Shops (Broadcast)
                    </>
                  )}
                </span>
                <p className="text-xs text-slate-200 truncate">
                  {item.message}
                </p>
              </div>

              <button
                type="button"
                disabled={isPending}
                onClick={() => handleHide(item.id)}
                className="px-2.5 py-1.5 rounded-xl bg-[#171B2B] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-[#2C334D] text-xs inline-flex items-center gap-1 shrink-0"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>ပိတ်မည်</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}