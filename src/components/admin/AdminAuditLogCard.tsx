"use client";

import { useState, useMemo } from "react";
import { Calendar, X } from "lucide-react";

export type AuditLogItem = {
  id: string;
  action: string;
  target: string;
  detail: string | null;
  createdAt: string; // ISO string
};

function getYangonDateISO(isoString: string): string {
  // Convert UTC timestamp to Asia/Yangon (+06:30) YYYY-MM-DD
  const dt = new Date(new Date(isoString).getTime() + 6.5 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

function formatYangonDisplay(isoString: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Yangon",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(isoString));
}

export default function AdminAuditLogCard({
  logs,
}: {
  logs: AuditLogItem[];
}) {
  const [selectedDate, setSelectedDate] = useState<string>("");

  const filteredLogs = useMemo(() => {
    if (!selectedDate) {
      // ရက်စွဲ မရွေးထားပါက နောက်ဆုံး ၁၀ ခုသာ ပြမည်
      return logs.slice(0, 10);
    }
    // ရက်စွဲ ရွေးထားပါက ထိုနေ့အတွင်း ဖြစ်ပျက်ခဲ့သည်များကို ပြမည်
    return logs.filter(
      (log) => getYangonDateISO(log.createdAt) === selectedDate,
    );
  }, [logs, selectedDate]);

  return (
    <div className="bg-[#171B2B] border border-[#2C334D] rounded-3xl p-5 sm:p-6 space-y-4">
      {/* Header + Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">
            Admin Audit Log (Recent Activity)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {selectedDate
              ? `Showing ${filteredLogs.length} action(s) on ${selectedDate}`
              : "Showing last 10 actions"}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter audit logs by date"
              className="pl-8 pr-3 py-1.5 bg-[#0F121D] border border-[#2C334D] focus:border-rose-500 rounded-xl font-mono text-xs text-slate-200 focus:outline-none"
            />
          </div>

          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate("")}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Log Rows */}
      {filteredLogs.length === 0 ? (
        <div className="py-8 text-center rounded-2xl bg-[#0F121D] border border-[#252B42]">
          <p className="text-xs text-slate-400">
            {selectedDate
              ? `No admin activity found on ${selectedDate}.`
              : "No admin activity recorded yet."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className="px-4 py-3 rounded-2xl bg-[#0F121D] border border-[#252B42] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/35">
                  {log.action}
                </span>
                <span className="font-semibold text-white">{log.target}</span>
                {log.detail && (
                  <span className="text-slate-400">— {log.detail}</span>
                )}
              </div>

              <span className="font-mono text-[11px] text-slate-500 shrink-0">
                {formatYangonDisplay(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}