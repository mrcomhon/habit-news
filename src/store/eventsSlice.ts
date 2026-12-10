import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createId } from "@/lib/id";
import type { CalendarEvent } from "@/types";
import { hydrate, importState, loadDemo, resetAll } from "./actions";

export interface EventsState {
  items: CalendarEvent[];
}

const initialState: EventsState = { items: [] };

export type EventDraft = Omit<CalendarEvent, "id">;

const eventsSlice = createSlice({
  name: "events",
  initialState,
  reducers: {
    eventAdded: {
      reducer(state, action: PayloadAction<CalendarEvent>) {
        state.items.push(action.payload);
      },
      prepare(draft: EventDraft) {
        return { payload: { ...draft, id: createId() } };
      },
    },
    eventUpdated(state, action: PayloadAction<CalendarEvent>) {
      const index = state.items.findIndex((e) => e.id === action.payload.id);
      if (index !== -1) state.items[index] = action.payload;
    },
    eventDeleted(state, action: PayloadAction<string>) {
      state.items = state.items.filter((e) => e.id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrate, (_state, action) => ({ items: action.payload.events }))
      .addCase(importState, (_state, action) => ({ items: action.payload.events }))
      .addCase(loadDemo, (_state, action) => ({ items: action.payload.events }))
      .addCase(resetAll, () => initialState);
  },
});

export const { eventAdded, eventUpdated, eventDeleted } = eventsSlice.actions;
export default eventsSlice.reducer;
