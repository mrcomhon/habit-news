import { plural } from "@/lib/format";

/** "1 раз в неделю", "3 раза в неделю", "5 раз в неделю" */
export function formatGoal(timesPerWeek: number): string {
  return `${timesPerWeek} ${plural(timesPerWeek, ["раз", "раза", "раз"])} в неделю`;
}

/** "1 день", "3 дня", "5 дней" */
export function formatDayCount(days: number): string {
  return `${days} ${plural(days, ["день", "дня", "дней"])}`;
}
