"use client";

import { useSyncExternalStore } from "react";
import { LayoutGrid, Table2 } from "lucide-react";

export type ViewMode = "table" | "card";

const listenersByKey = new Map<string, Set<() => void>>();

function subscribeKey(key: string, cb: () => void) {
  let set = listenersByKey.get(key);
  if (!set) {
    set = new Set();
    listenersByKey.set(key, set);
  }
  set.add(cb);
  return () => {
    set?.delete(cb);
  };
}

function readViewMode(key: string, fallback: ViewMode): ViewMode {
  if (typeof window === "undefined") return fallback;
  try {
    const val = window.localStorage.getItem(key);
    if (val === "table" || val === "card") return val;
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

function writeViewMode(key: string, next: ViewMode) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, next);
  } catch {
    // Ignore storage quota errors
  }
  listenersByKey.get(key)?.forEach((fn) => fn());
}

export function usePersistedViewMode(
  storageKey: string,
  defaultMode: ViewMode = "table",
): [ViewMode, (next: ViewMode) => void] {
  const mode = useSyncExternalStore(
    (cb) => subscribeKey(storageKey, cb),
    () => readViewMode(storageKey, defaultMode),
    () => defaultMode,
  );

  return [mode, (next: ViewMode) => writeViewMode(storageKey, next)];
}

export default function ViewModeToggle({
  mode,
  onChange,
  isMy,
}: {
  mode: ViewMode;
  onChange: (next: ViewMode) => void;
  isMy: boolean;
}) {
  return (
    <div className="inline-flex p-1 rounded-xl bg-[#111420] border border-[#262C42] shrink-0">
      <button
        type="button"
        onClick={() => onChange("table")}
        title={isMy ? "ဇယားပုံစံ" : "Table View"}
        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
          mode === "table"
            ? "bg-[#1D2338] text-white border border-[#343E60]"
            : "text-slate-400 hover:text-slate-200 border border-transparent"
        }`}
      >
        <Table2 className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{isMy ? "ဇယား" : "Table"}</span>
      </button>

      <button
        type="button"
        onClick={() => onChange("card")}
        title={isMy ? "ကတ်ပုံစံ" : "Card View"}
        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
          mode === "card"
            ? "bg-[#1D2338] text-white border border-[#343E60]"
            : "text-slate-400 hover:text-slate-200 border border-transparent"
        }`}
      >
        <LayoutGrid className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{isMy ? "ကတ်" : "Card"}</span>
      </button>
    </div>
  );
}
