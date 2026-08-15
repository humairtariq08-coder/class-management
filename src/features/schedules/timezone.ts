export const DEFAULT_TIMEZONE = "Asia/Karachi";

export interface KarachiDateParts {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
}

export function getKarachiParts(date: Date): KarachiDateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DEFAULT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    year: Number(value("year")),
    month: Number(value("month")),
    day: Number(value("day")),
    weekday: value("weekday").toUpperCase(),
    hour: Number(value("hour")),
    minute: Number(value("minute")),
  };
}

export function toKarachiIsoDate(date: Date): string {
  const { year, month, day } = getKarachiParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function addKarachiDays(date: Date, days: number): Date {
  const { year, month, day } = getKarachiParts(date);
  return new Date(Date.UTC(year, month - 1, day + days, 12));
}

export function formatKarachiDate(
  date: Date,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: DEFAULT_TIMEZONE,
    ...options,
  }).format(date);
}
