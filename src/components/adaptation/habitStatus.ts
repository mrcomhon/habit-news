// One-line answers to "why is there no suggestion for this habit?".
// They follow the same rules as getHabitSuggestions (src/lib/adaptation/habits.ts).

import { HABIT_RULES } from "@/lib/adaptation/config";
import type { Completion, SlotStat } from "@/lib/adaptation/habits";
import { addDays, daysBetween, formatShortDate, toDateKey } from "@/lib/date";
import { plural } from "@/lib/format";
import { SLOT_ADVERBS, SLOT_ORDER } from "@/lib/labels";
import type { Habit, TimeSlot } from "@/types";

const percent = (rate: number) => Math.round(rate * 100);

/** "5 раз в неделю" */
export function goalText(target: number): string {
  return `${target} ${plural(target, ["раз", "раза", "раз"])} в неделю`;
}

/** ["утром 0/5", "днём —", "вечером 10/10"]: done / all marks per time of day. */
export function slotRateItems(stats: Record<TimeSlot, SlotStat>): string[] {
  return SLOT_ORDER.map((slot) => {
    const s = stats[slot];
    return `${SLOT_ADVERBS[slot]} ${s.total === 0 ? "—" : `${s.done}/${s.total}`}`;
  });
}

/** "за 14 дн 7 из 10, 70%" */
export function completionText(c: Completion): string {
  const goal = Math.round(c.expected);
  // Done can exceed the goal: then "при цели", not "из".
  const done = c.done > goal ? `${c.done} при цели ${goal}` : `${c.done} из ${goal}`;
  return `за ${c.days} дн ${done}, ${percent(c.rate)}%`;
}

/** Tail for a suggestion the user rejected: " — отклонили, вернётся 17 декабря". */
function mutedTail(rejectedAt: string | undefined): string {
  if (!rejectedAt) return " — подсказка скрыта";
  const back = addDays(toDateKey(new Date(rejectedAt)), HABIT_RULES.suggestionMuteDays);
  return ` — подсказку отклонили, вернётся ${formatShortDate(back)}`;
}

/** Why the goal stays as it is. Called only when there is no goal suggestion. */
export function goalStatus(
  habit: Habit,
  completion: Completion,
  today: string,
  dismissed: Record<string, string>,
): string {
  const { lowCompletion, highCompletion, highCompletionMinMarks } = HABIT_RULES;
  const rate = `Выполнение ${percent(completion.rate)}%`;
  const target = habit.targetPerWeek;

  if (completion.rate < lowCompletion) {
    const age = daysBetween(toDateKey(new Date(habit.createdAt)), today);
    const below = `${rate} — ниже ${percent(lowCompletion)}%`;
    if (age < HABIT_RULES.minHabitAgeDays) {
      return `${below}, но привычке ${age} дн: цель снижаем после ${HABIT_RULES.minHabitAgeDays} дн`;
    }
    if (target <= HABIT_RULES.minTargetPerWeek) return `${below}, но цель уже минимальная`;
    return below + mutedTail(dismissed[`${habit.id}:goal-down:${target - 1}`]);
  }

  if (completion.rate > highCompletion) {
    const above = `${rate} — выше ${percent(highCompletion)}%`;
    if (completion.marks < highCompletionMinMarks) {
      return `${above}, но отметок ${completion.marks} из ${highCompletionMinMarks} нужных — цель не трогаем`;
    }
    if (target >= HABIT_RULES.maxTargetPerWeek) return `${above}, цель уже максимальная`;
    return above + mutedTail(dismissed[`${habit.id}:goal-up:${target + 1}`]);
  }

  return `${rate} — в пределах ${percent(lowCompletion)}–${percent(highCompletion)}%, цель не трогаем`;
}

/** Why the time of day stays as it is. Called only when there is no slot suggestion. */
export function slotStatus(
  habit: Habit,
  stats: Record<TimeSlot, SlotStat>,
  best: TimeSlot | null,
  dismissed: Record<string, string>,
): string {
  if (best === null) {
    const most = Math.max(...SLOT_ORDER.map((slot) => stats[slot].total));
    return `Для лучшего времени нужно ${HABIT_RULES.bestSlotMinMarks} отметок в одном времени дня, пока больше всего ${most}`;
  }
  if (best === habit.preferredSlot) {
    return `Лучше всего получается ${SLOT_ADVERBS[best]} — как и запланировано`;
  }
  return `Чаще получается ${SLOT_ADVERBS[best]}` + mutedTail(dismissed[`${habit.id}:slot:${best}`]);
}
