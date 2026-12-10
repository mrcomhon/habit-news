// Actions that several slices react to. Kept apart from the slices to avoid
// circular imports between them.

import { createAction } from "@reduxjs/toolkit";
import type {
  CalendarEvent,
  Checkin,
  Habit,
  HabitSuggestion,
  NewsItem,
  NewsSignal,
  PersistedState,
} from "@/types";

/** State read from localStorage on start (or an empty one). */
export const hydrate = createAction<PersistedState>("app/hydrate");

/** State loaded from an exported JSON file. */
export const importState = createAction<PersistedState>("app/importState");

/** «Сбросить всё»: every slice goes back to its initial state. */
export const resetAll = createAction("app/resetAll");

/** «Заполнить примером». */
export const loadDemo = createAction<{
  habits: Habit[];
  checkins: Checkin[];
  events: CalendarEvent[];
}>("app/loadDemo");

/** User reacted to a news card: «Открыть», «Сохранить» or «Не интересно». */
export const newsSignal = createAction<{ item: NewsItem; signal: NewsSignal; time: string }>(
  "news/signal",
);

/** User pressed «Применить» or «Не сейчас» on a habit suggestion. */
export const suggestionResolved = createAction<{
  suggestion: HabitSuggestion;
  habit: Habit;
  accepted: boolean;
  time: string;
}>("habits/suggestionResolved");
