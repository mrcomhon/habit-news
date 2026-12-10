import { configureStore, type ThunkAction, type UnknownAction } from "@reduxjs/toolkit";
import adaptation from "./adaptationSlice";
import events from "./eventsSlice";
import habits from "./habitsSlice";
import news from "./newsSlice";
import ui from "./uiSlice";

export function makeStore() {
  return configureStore({
    reducer: { habits, events, news, adaptation, ui },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
export type AppThunk<R = void> = ThunkAction<R, RootState, unknown, UnknownAction>;
