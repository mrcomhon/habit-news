// Free Russian-language RSS feeds that need no API key.
// Each one was checked live on 10.12.2026; see docs/decisions.md for the feeds
// that were tried and dropped.

import type { NewsCategory } from "@/types";

export interface NewsSource {
  /** Short stable id, stored in adaptation weights ("source:habr"). */
  id: string;
  /** Name shown on the news card. */
  name: string;
  url: string;
  /** Used when neither RSS categories nor the title give a category. */
  defaultCategory: NewsCategory;
}

export const NEWS_SOURCES: NewsSource[] = [
  {
    id: "habr",
    name: "Хабр",
    url: "https://habr.com/ru/rss/articles/?fl=ru",
    defaultCategory: "tech",
  },
  {
    id: "nplus1",
    name: "N + 1",
    url: "https://nplus1.ru/rss",
    defaultCategory: "science",
  },
  {
    id: "naked-science",
    name: "Naked Science",
    url: "https://naked-science.ru/feed",
    defaultCategory: "science",
  },
  {
    id: "kommersant",
    name: "Коммерсантъ",
    url: "https://www.kommersant.ru/RSS/section-economics.xml",
    defaultCategory: "business",
  },
  {
    id: "bbc",
    name: "BBC Русская служба",
    url: "https://feeds.bbci.co.uk/russian/rss.xml",
    defaultCategory: "world",
  },
  {
    id: "tengrinews",
    name: "Tengrinews",
    url: "https://tengrinews.kz/news.rss",
    defaultCategory: "world",
  },
  {
    id: "championat",
    name: "Чемпионат",
    url: "https://www.championat.com/rss/news/",
    defaultCategory: "sport",
  },
  {
    id: "lenta-culture",
    name: "Лента.ру · Культура",
    url: "https://lenta.ru/rss/news/culture",
    defaultCategory: "culture",
  },
  {
    id: "lenta-health",
    name: "Лента.ру · Здоровье",
    url: "https://lenta.ru/rss/news/wellness",
    defaultCategory: "health",
  },
];
