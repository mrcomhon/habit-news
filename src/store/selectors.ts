import { createSelector } from "@reduxjs/toolkit";
import { getHabitSuggestions, sortHabitsForToday } from "@/lib/adaptation/habits";
import { rankNews } from "@/lib/adaptation/news";
import { SCHEMA_VERSION } from "@/lib/storage";
import type { HabitSuggestion, PersistedState } from "@/types";
import type { RootState } from "./index";

export const selectHabits = (state: RootState) => state.habits.habits;
export const selectCheckins = (state: RootState) => state.habits.checkins;
export const selectEvents = (state: RootState) => state.events.items;
export const selectToday = (state: RootState) => state.ui.today;
export const selectAdaptation = (state: RootState) => state.adaptation;
export const selectWeights = (state: RootState) => state.adaptation.weights;
export const selectCounts = (state: RootState) => state.adaptation.counts;
export const selectLog = (state: RootState) => state.adaptation.log;
export const selectFeed = (state: RootState) => state.news.feed;
export const selectSaved = (state: RootState) => state.news.saved;
export const selectHidden = (state: RootState) => state.news.hidden;

/** Everything that goes to localStorage and to the JSON export. */
export const selectPersisted = createSelector(
  [
    selectHabits,
    selectCheckins,
    selectEvents,
    selectSaved,
    selectHidden,
    selectAdaptation,
  ],
  (habits, checkins, events, saved, hidden, adaptation): PersistedState => ({
    version: SCHEMA_VERSION,
    habits,
    checkins,
    events,
    news: { saved, hidden },
    adaptation,
  }),
);

export const selectHabitsForToday = createSelector(
  [selectHabits, selectCheckins, selectToday],
  (habits, checkins, today) => (today ? sortHabitsForToday(habits, checkins, today) : habits),
);

/** Today's progress for the header: "3 из 5". */
export const selectTodayProgress = createSelector(
  [selectHabits, selectCheckins, selectToday],
  (habits, checkins, today) => ({
    done: checkins.filter((c) => c.date === today && c.status === "done").length,
    total: habits.length,
  }),
);

/** Active suggestions of every habit, keyed by habit id. */
export const selectSuggestions = createSelector(
  [selectHabits, selectCheckins, selectToday, (state: RootState) => state.adaptation.dismissedSuggestions],
  (habits, checkins, today, dismissed) => {
    const result: Record<string, HabitSuggestion[]> = {};
    if (!today) return result;
    const now = new Date();
    for (const habit of habits) {
      const list = getHabitSuggestions(habit, checkins, today, dismissed, now);
      if (list.length > 0) result[habit.id] = list;
    }
    return result;
  },
);

/** Feed without hidden news, ordered by score. */
export const selectRankedNews = createSelector(
  [selectFeed, selectHidden, selectWeights],
  (feed, hidden, weights) => {
    const hiddenSet = new Set(hidden);
    const visible = feed.items.filter((item) => !hiddenSet.has(item.id));
    return rankNews(visible, weights, new Date());
  },
);
