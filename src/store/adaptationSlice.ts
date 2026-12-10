import { createSlice, current } from "@reduxjs/toolkit";
import { buildNewsLogEntries, buildSuggestionLogEntry, pushLog } from "@/lib/adaptation/log";
import { applyNewsSignal } from "@/lib/adaptation/news";
import { createEmptyAdaptation } from "@/lib/storage";
import type { AdaptationState } from "@/types";
import { hydrate, importState, newsSignal, resetAll, suggestionResolved } from "./actions";

const initialState: AdaptationState = createEmptyAdaptation();

const adaptationSlice = createSlice({
  name: "adaptation",
  initialState,
  reducers: {
    /** «Сбросить адаптацию»: weights, counts, log and rejected suggestions are cleared; data stays. */
    adaptationReset: () => createEmptyAdaptation(),
  },
  extraReducers: (builder) => {
    builder
      .addCase(newsSignal, (state, action) => {
        const { item, signal, time } = action.payload;
        const result = applyNewsSignal(current(state.weights), current(state.counts), item, signal);
        state.weights = result.weights;
        state.counts = result.counts;
        state.log = pushLog(current(state.log), buildNewsLogEntries(result.changes, signal, item, time));
      })
      .addCase(suggestionResolved, (state, action) => {
        const { suggestion, habit, accepted, time } = action.payload;
        const entry = buildSuggestionLogEntry(suggestion, habit, accepted, time);
        state.log = pushLog(current(state.log), [entry]);
        if (!accepted) state.dismissedSuggestions[suggestion.key] = time;
      })
      .addCase(hydrate, (_state, action) => action.payload.adaptation)
      .addCase(importState, (_state, action) => action.payload.adaptation)
      .addCase(resetAll, () => createEmptyAdaptation());
  },
});

export const { adaptationReset } = adaptationSlice.actions;
export default adaptationSlice.reducer;
