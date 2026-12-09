const YANGON_OFFSET_MINUTES = 6 * 60 + 30;

export function getTodayYangonISO(): string {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const yangonDate = new Date(utcMs + YANGON_OFFSET_MINUTES * 60_000);
  const year = yangonDate.getUTCFullYear();
  const month = String(yangonDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(yangonDate.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthYangonISO(): string {
  return getTodayYangonISO().slice(0, 7);
}

export function formatDateShort(dateInput: Date | string): string {
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const date = new Date(`${dateInput}T12:00:00+06:30`);
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Yangon",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date);
  }
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Yangon",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(dateInput: Date | string): string {
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return formatDateShort(dateInput);
  }
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Yangon",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}