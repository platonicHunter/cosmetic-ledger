"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronsUpDown, Check, Search, Plus, X } from "lucide-react";

export type ComboboxOption = {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
};

type Props = {
  options: ComboboxOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  allowClear?: boolean;
  onQuickCreate?: (name: string) => void;
  quickCreateLabel?: string;
};

export default function EntityCombobox({
  options,
  value,
  onChange,
  placeholder = "Select an option...",
  searchPlaceholder = "Type to search...",
  emptyText = "No matching records found",
  allowClear = false,
  onQuickCreate,
  quickCreateLabel = "Create",
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.id === value);

  const filtered = query.trim()
    ? options.filter((o) => {
        const q = query.toLowerCase();
        return (
          o.label.toLowerCase().includes(q) ||
          (o.sublabel && o.sublabel.toLowerCase().includes(q))
        );
      })
    : options;

  function closeDropdown() {
    setOpen(false);
    setQuery("");
  }

  function toggleDropdown() {
    setOpen((prev) => {
      if (prev) setQuery("");
      return !prev;
    });
  }

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleDropdown}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#0E111B] border rounded-2xl text-left text-sm transition-all ${
            open
              ? "border-rose-500 ring-4 ring-rose-500/15 bg-[#121624]"
              : "border-[#2B324B] hover:border-[#3E486B]"
          }`}
        >
          <div className="min-w-0 flex-1">
            {selected ? (
              <div className="flex items-center gap-2 truncate">
                <span className="font-medium text-slate-100 truncate">
                  {selected.label}
                </span>
                {selected.sublabel && (
                  <span className="text-xs text-slate-400 truncate">
                    ({selected.sublabel})
                  </span>
                )}
              </div>
            ) : (
              <span className="text-slate-500">{placeholder}</span>
            )}
          </div>
          <ChevronsUpDown className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        {allowClear && value && (
          <button
            type="button"
            onClick={() => onChange("")}
            title="Clear selection"
            className="p-2.5 rounded-2xl bg-[#0E111B] border border-[#2B324B] hover:border-rose-500/50 text-slate-400 hover:text-rose-300 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute z-40 mt-2 w-full rounded-2xl bg-[#171B2B] border border-[#323B59] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] overflow-hidden animate-fade-in">
          {/* Search Input */}
          <div className="p-2.5 border-b border-[#262C42]">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 bg-[#0E111B] border border-[#2B324B] rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-56 overflow-y-auto p-1.5 space-y-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                {emptyText}
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id);
                      closeDropdown();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-sm transition-colors ${
                      isSelected
                        ? "bg-rose-500/20 text-white border border-rose-500/40"
                        : "text-slate-200 hover:bg-[#22283E]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{opt.label}</p>
                      {opt.sublabel && (
                        <p className="text-xs text-slate-400 truncate">
                          {opt.sublabel}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {opt.badge && (
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-[#0F121D] text-slate-300 border border-[#2B324B]">
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="w-4 h-4 text-rose-400" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Inline Quick Create */}
          {onQuickCreate && query.trim().length > 0 && (
            <div className="p-2 border-t border-[#262C42] bg-[#121522]">
              <button
                type="button"
                onClick={() => {
                  const clean = query.trim();
                  closeDropdown();
                  onQuickCreate(clean);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {quickCreateLabel} &ldquo;{query.trim()}&rdquo;
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}