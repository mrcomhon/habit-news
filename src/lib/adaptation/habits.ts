// Habit adaptation: streak, completion, best time, suggestions, order. Pure functions only.
// Dates are local "YYYY-MM-DD" keys (see src/lib/date.ts).

import type { Checkin, CheckinStatus, Habit, HabitSuggestion, TimeSlot } from "@/types";
import { addDays, daysBetween, startOfWeek, toDateKey } from "@/lib/date";
import { plural } from "@/lib/format";
import { SLOT_ADVERBS, SLOT_ORDER } from "@/lib/labels";
import { HABIT_RULES } from "./config";

export interface Completion {
  /** "done" marks inside the window. */
  done: number;
  /** All marks (done + skipped) inside the window. */
  marks: number;
  /** How many times the goal expects: targetPerWeek * days / 7. */
  expected: number;
  /** min(1, done / expected); 0 when expected is 0. */
  rate: number;
  /** Window length actually used: min(windowDays, days since the habit was created + 1). */
  days: number;
}

export interface SlotStat {
  done: number;
  total: number;
  /** done / total, 0 when total is 0. */
  rate: number;
}

const DAY_MS = 86_400_000;

/** Day key → status of one habit's check-ins. */
function statusByDate(habitId: string, checkins: Checkin[]): Map<string, CheckinStatus> {
  const map = new Map<string, CheckinStatus>();
  for (const c of checkins) {
    if (c.habitId === habitId) map.set(c.date, c.status);
  }
  return map;
}

/** "done" marks of a habit between two day keys, both included. */
function countDone(habitId: string, checkins: Checkin[], from: string, to: string): number {
  return checkins.filter(
    (c) => c.habitId === habitId && c.status === "done" && c.date >= from && c.date <= to,
  ).length;
}

function isDoneOn(habitId: string, checkins: Checkin[], day: string): boolean {
  return checkins.some((c) => c.habitId === habitId && c.date === day && c.status === "done");
}

/** Whole days from the habit's creation day to today. */
function habitAgeDays(habit: Habit, today: string): number {
  return daysBetween(toDateKey(new Date(habit.createdAt)), today);
}

const percent = (rate: number) => Math.round(rate * 100);

/**
 * Consecutive days with a "done" mark ending today. If today has no "done"
 * yet, counting starts from yesterday (the streak is not lost until the day ends).
 */
export function getStreak(habitId: string, checkins: Checkin[], today: string): number {
  const status = statusByDate(habitId, checkins);
  let day = status.get(today) === "done" ? today : addDays(today, -1);
  let streak = 0;
  while (status.get(day) === "done") {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

/** Completion over the last HABIT_RULES.windowDays days including today. */
export function getCompletion(habit: Habit, checkins: Checkin[], today: string): Completion {
  // A young habit is measured only over the days it has existed (at least one).
  const days = Math.max(1, Math.min(HABIT_RULES.windowDays, habitAgeDays(habit, today) + 1));
  const from = addDays(today, -(days - 1));
  const inWindow = checkins.filter(
    (c) => c.habitId === habit.id && c.date >= from && c.date <= today,
  );
  const done = inWindow.filter((c) => c.status === "done").length;
  const expected = (habit.targetPerWeek * days) / 7;
  const rate = expected > 0 ? Math.min(1, done / expected) : 0;
  return { done, marks: inWindow.length, expected, rate, days };
}

/** Done rate per time slot. Marks with slot === null are ignored. */
export function getSlotStats(habitId: string, checkins: Checkin[]): Record<TimeSlot, SlotStat> {
  const stats: Record<TimeSlot, SlotStat> = {
    morning: { done: 0, total: 0, rate: 0 },
    day: { done: 0, total: 0, rate: 0 },
    evening: { done: 0, total: 0, rate: 0 },
  };
  for (const c of checkins) {
    if (c.habitId !== habitId || c.slot === null) continue;
    stats[c.slot].total++;
    if (c.status === "done") stats[c.slot].done++;
  }
  for (const slot of SLOT_ORDER) {
    const s = stats[slot];
    s.rate = s.total > 0 ? s.done / s.total : 0;
  }
  return stats;
}

function bestSlotOf(stats: Record<TimeSlot, SlotStat>): TimeSlot | null {
  let best: TimeSlot | null = null;
  for (const slot of SLOT_ORDER) {
    if (stats[slot].total < HABIT_RULES.bestSlotMinMarks) continue;
    // Strict ">" keeps the earlier slot of SLOT_ORDER on a tie.
    if (best === null || stats[slot].rate > stats[best].rate) best = slot;
  }
  return best;
}

/** Slot with the highest done rate among slots with >= bestSlotMinMarks marks; null if none. */
export function getBestSlot(habitId: string, checkins: Checkin[]): TimeSlot | null {
  return bestSlotOf(getSlotStats(habitId, checkins));
}

/**
 * At risk: no mark today (a skip counts as a decision) AND (streak >= 1 OR the weekly goal can no longer be
 * met without today: goal - doneThisWeek >= days left in the week including today).
 * Weeks start on Monday.
 */
export function isAtRisk(habit: Habit, checkins: Checkin[], today: string): boolean {
  // Any mark today — done or skipped on purpose — means the user already decided.
  if (checkins.some((x) => x.habitId === habit.id && x.date === today)) return false;
  if (getStreak(habit.id, checkins, today) >= 1) return true;
  const monday = startOfWeek(today);
  const doneThisWeek = countDone(habit.id, checkins, monday, today);
  const daysLeft = 7 - daysBetween(monday, today);
  return habit.targetPerWeek - doneThisWeek >= daysLeft;
}

/** "вечером 9 из 10 (90%)" or "утром нет отметок". */
function slotSummary(slot: TimeSlot, stat: SlotStat): string {
  if (stat.total === 0) return `${SLOT_ADVERBS[slot]} нет отметок`;
  return `${SLOT_ADVERBS[slot]} ${stat.done} из ${stat.total} (${percent(stat.rate)}%)`;
}

/** "до 1 раза", "до 4 раз" — genitive after "до". */
const timesAfterDo = (n: number) => `${n} ${plural(n, ["раза", "раз", "раз"])}`;

/**
 * Suggestions for one habit:
 * - "slot": best slot differs from preferredSlot → "Чаще получается вечером — перенести?";
 * - "goal-down": habit age >= minHabitAgeDays and rate < lowCompletion, goal > 1;
 * - "goal-up": rate > highCompletion with >= highCompletionMinMarks marks, goal < 7.
 * Suggestions whose key was rejected less than suggestionMuteDays ago are skipped.
 */
export function getHabitSuggestions(
  habit: Habit,
  checkins: Checkin[],
  today: string,
  dismissed: Record<string, string>,
  now: Date,
): HabitSuggestion[] {
  const result: HabitSuggestion[] = [];

  const add = (s: Omit<HabitSuggestion, "key" | "habitId">) => {
    const key = `${habit.id}:${s.type}:${s.proposed}`;
    const rejectedAt = dismissed[key];
    const muted =
      rejectedAt !== undefined &&
      now.getTime() - new Date(rejectedAt).getTime() < HABIT_RULES.suggestionMuteDays * DAY_MS;
    if (!muted) result.push({ key, habitId: habit.id, ...s });
  };

  const stats = getSlotStats(habit.id, checkins);
  const best = bestSlotOf(stats);
  if (best !== null && best !== habit.preferredSlot) {
    add({
      type: "slot",
      current: habit.preferredSlot,
      proposed: best,
      text: `Чаще получается ${SLOT_ADVERBS[best]} — перенести?`,
      reason: `${slotSummary(best, stats[best])}, ${slotSummary(habit.preferredSlot, stats[habit.preferredSlot])}`,
    });
  }

  const { done, marks, expected, rate, days } = getCompletion(habit, checkins, today);
  const target = habit.targetPerWeek;
  const goal = Math.round(expected);
  const pct = percent(rate);

  if (
    habitAgeDays(habit, today) >= HABIT_RULES.minHabitAgeDays &&
    rate < HABIT_RULES.lowCompletion &&
    target > HABIT_RULES.minTargetPerWeek
  ) {
    add({
      type: "goal-down",
      current: target,
      proposed: target - 1,
      text: `Снизить цель до ${timesAfterDo(target - 1)} в неделю?`,
      reason: `за ${days} дн выполнено ${done} из ${goal} (${pct}%) — меньше ${percent(HABIT_RULES.lowCompletion)}%`,
    });
  } else if (
    rate > HABIT_RULES.highCompletion &&
    marks >= HABIT_RULES.highCompletionMinMarks &&
    target < HABIT_RULES.maxTargetPerWeek
  ) {
    add({
      type: "goal-up",
      current: target,
      proposed: target + 1,
      text: `Повысить цель до ${timesAfterDo(target + 1)} в неделю?`,
      // "при цели", not "из": done can exceed the goal here.
      reason: `за ${days} дн выполнено ${done} при цели ${goal} (${pct}%) — больше ${percent(HABIT_RULES.highCompletion)}%, ${marks} ${plural(marks, ["отметка", "отметки", "отметок"])}`,
    });
  }

  return result;
}

/** Order for «Привычки сегодня»: not done and at risk → not done → done today. Stable inside groups. */
export function sortHabitsForToday(habits: Habit[], checkins: Checkin[], today: string): Habit[] {
  const group = new Map<string, number>();
  for (const habit of habits) {
    let g = 1;
    if (isDoneOn(habit.id, checkins, today)) g = 2;
    else if (isAtRisk(habit, checkins, today)) g = 0;
    group.set(habit.id, g);
  }
  // Array.prototype.sort is stable, so the original order is kept inside a group.
  return [...habits].sort((a, b) => (group.get(a.id) ?? 1) - (group.get(b.id) ?? 1));
}
