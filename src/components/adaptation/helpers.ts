// Small formatting helpers shared by the sections of the «Адаптация» panel.

import { formatWeight, plural } from "@/lib/format";
import type { AdaptationLogEntry, LogSignal, PersistedState } from "@/types";

/** Tag text of each log signal. */
export const SIGNAL_TAGS: Record<LogSignal, string> = {
  open: "Открыли",
  save: "Сохранили",
  dismiss: "Не интересно",
  "suggestion-applied": "Подсказка применена",
  "suggestion-rejected": "Подсказка отклонена",
};

/** Direction of a change: decides the color and the arrow. */
export type Tone = "up" | "down" | "neutral";

export function toneOf(value: number, neutral: number): Tone {
  if (value > neutral) return "up";
  if (value < neutral) return "down";
  return "neutral";
}

/** "1.45", "−0.05": two decimals with a typographic minus. */
export function formatNumber(value: number): string {
  const text = formatWeight(Math.abs(value));
  return value < 0 && text !== "0.00" ? `−${text}` : text;
}

/** "+0.10", "−0.05", "0.00": for keyword weights and steps. */
export function formatSigned(value: number): string {
  const text = formatNumber(value);
  return value > 0 && text !== "0.00" ? `+${text}` : text;
}

/**
 * Value of a log entry: weights with two decimals, keyword weights with a sign,
 * habit goals as whole numbers, time slots ("Утро") as they are.
 */
export function formatLogValue(entry: AdaptationLogEntry, value: number | string): string {
  if (typeof value === "string") return value;
  if (entry.target.startsWith("habit:")) return String(value);
  if (entry.target.startsWith("keyword:")) return formatSigned(value);
  return formatWeight(value);
}

/**
 * True when the last action changed this target. A highlight "habit:<id>"
 * also matches the log target "habit:<id>:targetPerWeek".
 */
export function isHighlighted(highlights: string[], target: string): boolean {
  return highlights.some((h) => target === h || target.startsWith(`${h}:`));
}

/** "4 привычки, 5 событий, 17 записей журнала" — for export and import toasts. */
export function describeData(state: PersistedState): string {
  const habits = state.habits.length;
  const events = state.events.length;
  const entries = state.adaptation.log.length;
  return [
    `${habits} ${plural(habits, ["привычка", "привычки", "привычек"])}`,
    `${events} ${plural(events, ["событие", "события", "событий"])}`,
    `${entries} ${plural(entries, ["запись журнала", "записи журнала", "записей журнала"])}`,
  ].join(", ");
}

/** Saves text as a file through a temporary <a download>. */
export function downloadJson(fileName: string, text: string): void {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start the download a bit later, so the URL lives one more second.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
