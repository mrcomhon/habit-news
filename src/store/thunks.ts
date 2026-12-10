// Actions with a visible response: the store changes, then a toast explains what happened.

import { slotOfDate } from "@/lib/date";
import { formatWeight, plural } from "@/lib/format";
import type { AdaptationLogEntry, HabitSuggestion, NewsItem, NewsSignal } from "@/types";
import { newsSignal, suggestionResolved } from "./actions";
import { checkinCleared, checkinSet } from "./habitsSlice";
import type { AppThunk } from "./index";
import { highlightsSet, toastShown, type ToastTone } from "./uiSlice";

const SIGNAL_PREFIX: Record<NewsSignal, string> = {
  open: "Открыли новость.",
  save: "Сохранено.",
  dismiss: "Скрыто.",
};

function describeChange(entry: AdaptationLogEntry): string {
  const before = Number(entry.before);
  const after = Number(entry.after);
  const verb = after > before ? "повышен" : "снижен";
  return `Вес «${entry.label.replace(/[«»]/g, "")}» ${verb}: ${formatWeight(before)} → ${formatWeight(after)}`;
}

export const sendNewsSignal =
  (item: NewsItem, signal: NewsSignal): AppThunk =>
  (dispatch, getState) => {
    const time = new Date().toISOString();
    dispatch(newsSignal({ item, signal, time }));

    const entries = getState().adaptation.log.filter((e) => e.time === time);
    dispatch(highlightsSet(entries.map((e) => e.target)));

    const tone: ToastTone = signal === "dismiss" ? "down" : "up";
    if (entries.length === 0) {
      dispatch(toastShown(`${SIGNAL_PREFIX[signal]} Веса уже на пределе, порядок не изменится.`, "info"));
      return;
    }
    const main = entries.find((e) => e.target.startsWith("category:")) ?? entries[0];
    const rest = entries.length - 1;
    const tail = rest > 0 ? ` и ещё ${rest} ${plural(rest, ["вес", "веса", "весов"])}` : "";
    dispatch(toastShown(`${SIGNAL_PREFIX[signal]} ${describeChange(main)}${tail}`, tone));
  };

export const resolveSuggestion =
  (suggestion: HabitSuggestion, accepted: boolean): AppThunk =>
  (dispatch, getState) => {
    const habit = getState().habits.habits.find((h) => h.id === suggestion.habitId);
    if (!habit) return;
    const time = new Date().toISOString();
    dispatch(suggestionResolved({ suggestion, habit, accepted, time }));
    dispatch(highlightsSet([`habit:${habit.id}`]));
    dispatch(
      toastShown(
        accepted
          ? `${habit.icon} ${habit.name}: применено — ${suggestion.text.replace(/\?$/, "").toLowerCase()}`
          : `Подсказка для «${habit.name}» скрыта на 7 дней. Записано в журнал.`,
        accepted ? "success" : "info",
      ),
    );
  };

/**
 * «Сделал» / «Пропустил». A second click on the same status removes the mark.
 * Marks for today remember the time of day; backdated marks get slot = null.
 */
export const toggleCheckin =
  (habitId: string, date: string, status: "done" | "skipped"): AppThunk =>
  (dispatch, getState) => {
    const state = getState();
    const habit = state.habits.habits.find((h) => h.id === habitId);
    if (!habit) return;
    const existing = state.habits.checkins.find((c) => c.habitId === habitId && c.date === date);

    if (existing?.status === status) {
      dispatch(checkinCleared({ habitId, date }));
      dispatch(toastShown(`${habit.icon} ${habit.name}: отметка снята`, "info"));
      return;
    }

    const now = new Date();
    const isToday = date === state.ui.today;
    dispatch(
      checkinSet({
        habitId,
        date,
        status,
        markedAt: now.toISOString(),
        slot: isToday ? slotOfDate(now) : null,
      }),
    );
    dispatch(
      toastShown(
        status === "done"
          ? `${habit.icon} ${habit.name}: отмечено «сделал»${isToday ? "" : " задним числом"}`
          : `${habit.icon} ${habit.name}: отмечено «пропустил»`,
        status === "done" ? "success" : "info",
      ),
    );
  };
