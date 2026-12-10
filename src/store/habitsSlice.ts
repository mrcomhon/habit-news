import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createId } from "@/lib/id";
import type { Checkin, CheckinStatus, Habit, TimeSlot } from "@/types";
import { hydrate, importState, loadDemo, resetAll, suggestionResolved } from "./actions";

export interface HabitsState {
  habits: Habit[];
  checkins: Checkin[];
}

const initialState: HabitsState = { habits: [], checkins: [] };

export type HabitDraft = Pick<Habit, "name" | "icon" | "targetPerWeek" | "preferredSlot">;

const habitsSlice = createSlice({
  name: "habits",
  initialState,
  reducers: {
    habitAdded: {
      reducer(state, action: PayloadAction<Habit>) {
        state.habits.push(action.payload);
      },
      prepare(draft: HabitDraft) {
        return {
          payload: { ...draft, id: createId(), createdAt: new Date().toISOString() },
        };
      },
    },
    habitUpdated(state, action: PayloadAction<{ id: string } & Partial<HabitDraft>>) {
      const habit = state.habits.find((h) => h.id === action.payload.id);
      if (habit) Object.assign(habit, action.payload);
    },
    habitDeleted(state, action: PayloadAction<string>) {
      state.habits = state.habits.filter((h) => h.id !== action.payload);
      state.checkins = state.checkins.filter((c) => c.habitId !== action.payload);
    },
    /** Creates or replaces the mark of a habit for a day. */
    checkinSet: {
      reducer(state, action: PayloadAction<Checkin>) {
        const { habitId, date } = action.payload;
        state.checkins = state.checkins.filter((c) => !(c.habitId === habitId && c.date === date));
        state.checkins.push(action.payload);
      },
      prepare(input: {
        habitId: string;
        date: string;
        status: CheckinStatus;
        markedAt: string;
        slot: TimeSlot | null;
      }) {
        return { payload: { ...input, id: createId() } };
      },
    },
    /** Removes the mark of a habit for a day (second click on the same button). */
    checkinCleared(state, action: PayloadAction<{ habitId: string; date: string }>) {
      const { habitId, date } = action.payload;
      state.checkins = state.checkins.filter((c) => !(c.habitId === habitId && c.date === date));
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrate, (_state, action) => ({
        habits: action.payload.habits,
        checkins: action.payload.checkins,
      }))
      .addCase(importState, (_state, action) => ({
        habits: action.payload.habits,
        checkins: action.payload.checkins,
      }))
      .addCase(loadDemo, (_state, action) => ({
        habits: action.payload.habits,
        checkins: action.payload.checkins,
      }))
      .addCase(resetAll, () => initialState)
      .addCase(suggestionResolved, (state, action) => {
        const { suggestion, accepted } = action.payload;
        if (!accepted) return;
        const habit = state.habits.find((h) => h.id === suggestion.habitId);
        if (!habit) return;
        if (suggestion.type === "slot") {
          habit.preferredSlot = suggestion.proposed as TimeSlot;
        } else {
          habit.targetPerWeek = suggestion.proposed as number;
        }
      });
  },
});

export const { habitAdded, habitUpdated, habitDeleted, checkinSet, checkinCleared } =
  habitsSlice.actions;
export default habitsSlice.reducer;
