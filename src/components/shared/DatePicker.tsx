"use client";

import { useState } from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatDateShort } from "@/lib/date";

type Props = {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
};

function parseISODate(iso: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function DatePicker({
  value,
  onChange,
  placeholder = "Pick a date",
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const selectedDate = parseISODate(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        disabled={disabled}
        className="w-full inline-flex items-center justify-start gap-2 rounded-2xl bg-[#0E111B] border border-[#2B324B] hover:bg-[#161B2B] hover:border-[#3E486B] text-left font-normal text-xs sm:text-sm text-slate-100 h-10 px-3.5 transition-colors disabled:opacity-50"
      >
        <CalendarIcon className="w-4 h-4 text-rose-400 shrink-0" />
        <span className="truncate">
          {value ? formatDateShort(value) : placeholder}
        </span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto p-0 bg-[#171B2B] border-[#323B59] text-slate-100 rounded-2xl shadow-2xl"
      >
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={(date) => {
            if (date) {
              onChange(toISODate(date));
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
