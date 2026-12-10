// Small pure helpers for the calendar block.

import { addDays, formatShortDate, parseDateKey, toDateKey } from "@/lib/date";
import { plural } from "@/lib/format";
import type { CalendarEvent, Checkin, CheckinStatus, Habit } from "@/types";

export interface VisibleMonth {
  year: number;
  /** 0 = January, like Date#getMonth. */
  month: number;
}

export type DayKind = "today" | "past" | "future";

export const DAY_KIND_LABELS: Record<DayKind, string> = {
  today: "Сегодня",
  past: "Прошедший день",
  future: "Будущий день",
};

export interface HabitMark {
  habitId: string;
  /** null — the habit existed that day but has no mark. */
  status: CheckinStatus | null;
}

export function monthOf(dateKey: string): VisibleMonth {
  const date = parseDateKey(dateKey);
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function shiftMonth({ year, month }: VisibleMonth, delta: number): VisibleMonth {
  // new Date handles month overflow: month 12 becomes January of the next year.
  const date = new Date(year, month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function getDayKind(date: string, today: string): DayKind {
  if (date === today) return "today";
  return date < today ? "past" : "future";
}

/** Habits that already existed on that day: a habit created on the 5th does not count on the 3rd. */
export function habitsOnDay(habits: Habit[], date: string): Habit[] {
  return habits.filter((habit) => toDateKey(new Date(habit.createdAt)) <= date);
}

/** Day key → (habit id → status). Built once so each calendar cell is a quick lookup. */
export function groupMarksByDate(checkins: Checkin[]): Map<string, Map<string, CheckinStatus>> {
  const result = new Map<string, Map<string, CheckinStatus>>();
  for (const c of checkins) {
    let day = result.get(c.date);
    if (!day) {
      day = new Map();
      result.set(c.date, day);
    }
    day.set(c.habitId, c.status);
  }
  return result;
}

/** Day key → number of events. */
export function countEventsByDate(events: CalendarEvent[]): Map<string, number> {
  const result = new Map<string, number>();
  for (const e of events) result.set(e.date, (result.get(e.date) ?? 0) + 1);
  return result;
}

/** Marks of every habit that existed on the day, in the habits' order. */
export function getDayMarks(
  date: string,
  habits: Habit[],
  marksByDate: Map<string, Map<string, CheckinStatus>>,
): HabitMark[] {
  const marks = marksByDate.get(date);
  return habitsOnDay(habits, date).map((habit) => ({
    habitId: habit.id,
    status: marks?.get(habit.id) ?? null,
  }));
}

/** By date, then time; all-day events ("" time) go first inside a day. */
export function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.time.localeCompare(b.time) ||
      a.title.localeCompare(b.title, "ru"),
  );
}

/** "1 событие", "2 события", "5 событий" */
export function formatEventCount(count: number): string {
  return `${count} ${plural(count, ["событие", "события", "событий"])}`;
}

/** "Сегодня", "Завтра" or "14 декабря". */
export function relativeDayLabel(date: string, today: string): string {
  if (date === today) return "Сегодня";
  if (date === addDays(today, 1)) return "Завтра";
  return formatShortDate(date);
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
