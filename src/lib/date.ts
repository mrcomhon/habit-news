// Date helpers. Days are stored as local "YYYY-MM-DD" keys: a habit marked at
// 23:30 belongs to the user's day, not to a UTC day.

import type { TimeSlot } from "@/types";

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local midnight of the given day. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, days: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  const ms = parseDateKey(to).getTime() - parseDateKey(from).getTime();
  return Math.round(ms / 86_400_000);
}

/** Monday of the week that contains the day. */
export function startOfWeek(key: string): string {
  const day = parseDateKey(key).getDay(); // 0 = Sunday
  const shift = day === 0 ? -6 : 1 - day;
  return addDays(key, shift);
}

/** Morning 05–12, day 12–18, evening 18–05. */
export function slotOfHour(hour: number): TimeSlot {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "day";
  return "evening";
}

export function slotOfDate(date: Date): TimeSlot {
  return slotOfHour(date.getHours());
}

/**
 * Month grid for a calendar: weeks from Monday to Sunday, days of the
 * neighbouring months included so every week is full.
 */
export function monthMatrix(year: number, month: number): string[][] {
  const first = toDateKey(new Date(year, month, 1));
  const last = toDateKey(new Date(year, month + 1, 0));
  let cursor = startOfWeek(first);
  const end = addDays(startOfWeek(last), 6);
  const weeks: string[][] = [];
  while (cursor <= end) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(cursor);
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export function hoursBetween(fromIso: string, to: Date): number {
  return Math.max(0, (to.getTime() - new Date(fromIso).getTime()) / 3_600_000);
}

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Доброе утро";
  if (hour >= 12 && hour < 18) return "Добрый день";
  if (hour >= 18 && hour < 23) return "Добрый вечер";
  return "Доброй ночи";
}

const longDate = new Intl.DateTimeFormat("ru-RU", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

const monthTitle = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" });

const shortDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });

/** "четверг, 10 декабря" */
export function formatLongDate(key: string): string {
  return longDate.format(parseDateKey(key));
}

/** "Декабрь 2026" */
export function formatMonthTitle(year: number, month: number): string {
  const text = monthTitle.format(new Date(year, month, 1)).replace(" г.", "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "10 декабря" */
export function formatShortDate(key: string): string {
  return shortDate.format(parseDateKey(key));
}

/** "20:14" in local time. */
export function formatClock(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "только что", "25 мин назад", "2 ч назад", "3 дн назад" */
export function formatAge(ageHours: number): string {
  if (ageHours < 1 / 12) return "только что";
  if (ageHours < 1) return `${Math.round(ageHours * 60)} мин назад`;
  if (ageHours < 48) return `${Math.round(ageHours)} ч назад`;
  return `${Math.round(ageHours / 24)} дн назад`;
}
