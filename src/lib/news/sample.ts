// Fallback news: used offline, when every feed fails, and with NEWS_SOURCE=sample.
// The items are made up; their links contain "sample" so they are easy to tell apart.

import sampleData from "@/data/sample-news.json";
import type { NewsItem } from "@/types";

/** The newest sample item is shown as published this long before "now". */
export const SAMPLE_NEWEST_AGE_MS = 20 * 60 * 1000;

const SAMPLE_ITEMS = sampleData as NewsItem[];

/**
 * Returns the sample set with dates moved to the present: the newest item is
 * 20 minutes old and the gaps between items stay the same as in the JSON.
 */
export function loadSampleNews(now: Date): NewsItem[] {
  const times = SAMPLE_ITEMS.map((item) => Date.parse(item.publishedAt));
  const shift = now.getTime() - SAMPLE_NEWEST_AGE_MS - Math.max(...times);
  return SAMPLE_ITEMS.map((item, index) => ({
    ...item,
    publishedAt: new Date(times[index] + shift).toISOString(),
  })).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}
