"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { toDateKey } from "@/lib/date";
import { THEME_KEY, createEmptyState, loadState, saveState } from "@/lib/storage";
import { makeStore } from "@/store";
import { hydrate } from "@/store/actions";
import { selectPersisted } from "@/store/selectors";
import { themeSet, todaySet, type Theme } from "@/store/uiSlice";

function readTheme(): Theme {
  const saved = window.localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * Creates the store once, reads localStorage after mount (the server has no
 * localStorage, so the first render is a skeleton) and writes every change back.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(makeStore);

  useEffect(() => {
    store.dispatch(todaySet(toDateKey(new Date())));
    store.dispatch(themeSet(readTheme()));
    store.dispatch(hydrate(loadState() ?? createEmptyState()));

    let last = selectPersisted(store.getState());
    let lastTheme = store.getState().ui.theme;
    const unsubscribe = store.subscribe(() => {
      const state = store.getState();
      const next = selectPersisted(state);
      if (next !== last) {
        last = next;
        saveState(next);
      }
      if (state.ui.theme !== lastTheme) {
        lastTheme = state.ui.theme;
        document.documentElement.dataset.theme = lastTheme;
        window.localStorage.setItem(THEME_KEY, lastTheme);
      }
    });

    // The page may stay open past midnight: keep "today" correct.
    const timer = window.setInterval(() => {
      const key = toDateKey(new Date());
      if (key !== store.getState().ui.today) store.dispatch(todaySet(key));
    }, 60_000);

    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [store]);

  return <Provider store={store}>{children}</Provider>;
}
