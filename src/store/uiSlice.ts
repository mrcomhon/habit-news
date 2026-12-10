// Interface state: never saved to localStorage (the theme has its own key).

import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createId } from "@/lib/id";
import type { NewsCategory } from "@/types";
import { hydrate } from "./actions";

export type MobileTab = "today" | "calendar" | "news" | "adaptation";
export type Theme = "light" | "dark";
export type NewsFilter = NewsCategory | "all" | "saved";

export type ToastTone = "info" | "success" | "up" | "down";

export interface Toast {
  id: string;
  text: string;
  tone: ToastTone;
}

export interface UiState {
  /** True after localStorage was read. Until then the page shows a skeleton. */
  hydrated: boolean;
  /** Today's local day key. Kept in the store so every part uses the same "today". */
  today: string;
  theme: Theme;
  toasts: Toast[];
  mobileTab: MobileTab;
  /** Day open in the calendar day panel, or null. */
  selectedDate: string | null;
  onboardingOpen: boolean;
  /** Adaptation targets changed by the last action ("category:tech"), highlighted in the panel. */
  highlights: string[];
  newsFilter: NewsFilter;
}

const initialState: UiState = {
  hydrated: false,
  today: "",
  theme: "light",
  toasts: [],
  mobileTab: "today",
  selectedDate: null,
  onboardingOpen: false,
  highlights: [],
  newsFilter: "all",
};

const MAX_TOASTS = 3;

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toastShown: {
      reducer(state, action: PayloadAction<Toast>) {
        state.toasts = [...state.toasts, action.payload].slice(-MAX_TOASTS);
      },
      prepare(text: string, tone: ToastTone = "info") {
        return { payload: { id: createId(), text, tone } };
      },
    },
    toastDismissed(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    themeSet(state, action: PayloadAction<Theme>) {
      state.theme = action.payload;
    },
    todaySet(state, action: PayloadAction<string>) {
      state.today = action.payload;
    },
    mobileTabSet(state, action: PayloadAction<MobileTab>) {
      state.mobileTab = action.payload;
    },
    dayOpened(state, action: PayloadAction<string | null>) {
      state.selectedDate = action.payload;
    },
    onboardingToggled(state, action: PayloadAction<boolean>) {
      state.onboardingOpen = action.payload;
    },
    highlightsSet(state, action: PayloadAction<string[]>) {
      state.highlights = action.payload;
    },
    newsFilterSet(state, action: PayloadAction<NewsFilter>) {
      state.newsFilter = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(hydrate, (state) => {
      state.hydrated = true;
    });
  },
});

export const {
  toastShown,
  toastDismissed,
  themeSet,
  todaySet,
  mobileTabSet,
  dayOpened,
  onboardingToggled,
  highlightsSet,
  newsFilterSet,
} = uiSlice.actions;
export default uiSlice.reducer;
