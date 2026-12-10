import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { NewsItem, NewsResponse } from "@/types";
import { hydrate, importState, newsSignal, resetAll } from "./actions";

const HIDDEN_LIMIT = 500;

export interface FeedState {
  status: "idle" | "loading" | "ready" | "error";
  mode: NewsResponse["mode"] | null;
  items: NewsItem[];
  fetchedAt: string | null;
  failedSources: string[];
}

export interface NewsState {
  /** Persisted. */
  saved: NewsItem[];
  /** Persisted: ids hidden with «Не интересно». */
  hidden: string[];
  /** Not persisted: the feed is loaded from /api/news on every start. */
  feed: FeedState;
}

const initialFeed: FeedState = {
  status: "idle",
  mode: null,
  items: [],
  fetchedAt: null,
  failedSources: [],
};

const initialState: NewsState = { saved: [], hidden: [], feed: initialFeed };

export const fetchNews = createAsyncThunk("news/fetch", async () => {
  const response = await fetch("/api/news");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as NewsResponse;
});

const newsSlice = createSlice({
  name: "news",
  initialState,
  reducers: {
    /** Second click on «Сохранить»: removes from saved, weights stay as they are. */
    newsUnsaved(state, action: PayloadAction<string>) {
      state.saved = state.saved.filter((n) => n.id !== action.payload);
    },
    /** «Вернуть» after «Не интересно» (the weight change stays in the log). */
    newsUnhidden(state, action: PayloadAction<string>) {
      state.hidden = state.hidden.filter((id) => id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNews.pending, (state) => {
        state.feed.status = "loading";
      })
      .addCase(fetchNews.fulfilled, (state, action) => {
        state.feed = { status: "ready", ...action.payload };
      })
      .addCase(fetchNews.rejected, (state) => {
        state.feed.status = "error";
      })
      .addCase(newsSignal, (state, action) => {
        const { item, signal } = action.payload;
        if (signal === "save" && !state.saved.some((n) => n.id === item.id)) {
          state.saved.unshift(item);
        }
        if (signal === "dismiss") {
          state.saved = state.saved.filter((n) => n.id !== item.id);
          if (!state.hidden.includes(item.id)) {
            state.hidden = [...state.hidden, item.id].slice(-HIDDEN_LIMIT);
          }
        }
      })
      .addCase(hydrate, (state, action) => {
        state.saved = action.payload.news.saved;
        state.hidden = action.payload.news.hidden;
      })
      .addCase(importState, (state, action) => {
        state.saved = action.payload.news.saved;
        state.hidden = action.payload.news.hidden;
      })
      .addCase(resetAll, (state) => {
        state.saved = [];
        state.hidden = [];
      });
  },
});

export const { newsUnsaved, newsUnhidden } = newsSlice.actions;
export default newsSlice.reducer;
