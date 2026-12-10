// Adaptation log: every change of a weight or a parameter becomes an entry.

import type {
  AdaptationLogEntry,
  Habit,
  HabitSuggestion,
  NewsItem,
  NewsSignal,
  TimeSlot,
} from "@/types";
import { truncate } from "@/lib/format";
import { SLOT_LABELS } from "@/lib/labels";
import { LOG_LIMIT } from "./config";
import type { WeightChange } from "./news";

/** Titles in log reasons are cut to this length. */
const TITLE_MAX = 60;

const NEWS_REASONS: Record<NewsSignal, (title: string) => string> = {
  open: (title) => `открыли новость «${title}»`,
  save: (title) => `сохранили новость «${title}»`,
  dismiss: (title) => `«Не интересно»: «${title}»`,
};

/**
 * One entry per change. target: "category:tech" | "source:habr" | "keyword:слово".
 * reason: "открыли новость «…»", "сохранили новость «…»", "«Не интересно»: «…»"
 * (title truncated to ~60 chars). id must be unique within the call.
 */
export function buildNewsLogEntries(
  changes: WeightChange[],
  signal: NewsSignal,
  item: NewsItem,
  time: string,
): AdaptationLogEntry[] {
  const reason = NEWS_REASONS[signal](truncate(item.title, TITLE_MAX));
  return changes.map((change) => {
    const target = `${change.kind}:${change.key}`;
    return {
      id: `${time}:${signal}:${target}`,
      time,
      signal,
      target,
      label: change.label,
      before: change.before,
      after: change.after,
      reason,
    };
  });
}

/** Slots are logged as labels ("Утро"), goals as numbers. */
const logValue = (value: number | TimeSlot) =>
  typeof value === "number" ? value : SLOT_LABELS[value];

/**
 * Entry for an applied or rejected habit suggestion.
 * target: "habit:<id>:targetPerWeek" | "habit:<id>:preferredSlot".
 * Applied: before = current, after = proposed. Rejected: before = after = current.
 * Slots are logged as labels ("Утро" → "Вечер").
 */
export function buildSuggestionLogEntry(
  suggestion: HabitSuggestion,
  habit: Habit,
  accepted: boolean,
  time: string,
): AdaptationLogEntry {
  const isSlot = suggestion.type === "slot";
  const field = isSlot ? "preferredSlot" : "targetPerWeek";
  const name = [habit.icon, habit.name].filter(Boolean).join(" ");
  const before = logValue(suggestion.current);
  return {
    id: `${time}:${suggestion.key}`,
    time,
    signal: accepted ? "suggestion-applied" : "suggestion-rejected",
    target: `habit:${habit.id}:${field}`,
    label: `${name} — ${isSlot ? "лучшее время" : "цель в неделю"}`,
    before,
    after: accepted ? logValue(suggestion.proposed) : before,
    reason: `${suggestion.text} — ${accepted ? "применили" : "отклонили"} (${suggestion.reason})`,
  };
}

/** New entries go first (in the given order); the log is cut to LOG_LIMIT. */
export function pushLog(
  log: AdaptationLogEntry[],
  entries: AdaptationLogEntry[],
): AdaptationLogEntry[] {
  return [...entries, ...log].slice(0, LOG_LIMIT);
}
