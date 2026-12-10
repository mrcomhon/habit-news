// Reads all feeds on the server, merges them and keeps the result in memory.
// If no feed answers, the sample set is returned instead.

import type { NewsItem, NewsResponse } from "@/types";
import { parseFeed } from "./parse";
import { loadSampleNews } from "./sample";
import { NEWS_SOURCES, type NewsSource } from "./sources";

export const NEWS_CACHE_TTL_MS = 15 * 60 * 1000;
/** Offline fallback is kept only for a minute, so live news come back soon after the network. */
export const NEWS_FALLBACK_TTL_MS = 60 * 1000;
export const FEED_TIMEOUT_MS = 6000;
export const MAX_ITEMS_PER_SOURCE = 12;
export const MAX_ITEMS_TOTAL = 80;
const USER_AGENT = "habit-news/0.1 (RSS reader)";

type NewsMode = NewsResponse["mode"];

export interface GetNewsOptions {
  mode?: NewsMode;
  /** Current time; tests pass a fixed one. */
  now?: Date;
  /** Replaced by a mock in tests. */
  fetchImpl?: typeof fetch;
}

// One entry per mode. Lives as long as the server process.
const cache = new Map<NewsMode, { response: NewsResponse; expiresAt: number }>();

export function clearNewsCache(): void {
  cache.clear();
}

export async function getNews(options: GetNewsOptions = {}): Promise<NewsResponse> {
  const mode = options.mode ?? "live";
  const now = options.now ?? new Date();

  const cached = cache.get(mode);
  if (cached && cached.expiresAt > now.getTime()) return cached.response;

  const response =
    mode === "sample"
      ? sampleResponse(now, [])
      : await readLiveFeeds(now, options.fetchImpl ?? fetch);

  const isOfflineFallback = mode === "live" && response.mode === "sample";
  const ttl = isOfflineFallback ? NEWS_FALLBACK_TTL_MS : NEWS_CACHE_TTL_MS;
  cache.set(mode, { response, expiresAt: now.getTime() + ttl });
  return response;
}

async function readLiveFeeds(now: Date, fetchImpl: typeof fetch): Promise<NewsResponse> {
  // allSettled: one slow or broken feed must not break the others.
  const results = await Promise.allSettled(
    NEWS_SOURCES.map((source) => fetchFeed(source, fetchImpl)),
  );

  const items: NewsItem[] = [];
  const failedSources: string[] = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      items.push(...newestFirst(result.value).slice(0, MAX_ITEMS_PER_SOURCE));
    } else {
      const { name } = NEWS_SOURCES[index];
      failedSources.push(name);
      // The reason goes to the server log only: the client needs just the name.
      const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.warn(`[news] feed failed: ${name}: ${reason}`);
    }
  });

  const merged = newestFirst(dedupe(items)).slice(0, MAX_ITEMS_TOTAL);
  if (merged.length === 0) return sampleResponse(now, failedSources);
  return { mode: "live", items: merged, fetchedAt: now.toISOString(), failedSources };
}

async function fetchFeed(source: NewsSource, fetchImpl: typeof fetch): Promise<NewsItem[]> {
  const response = await fetchImpl(source.url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    cache: "no-store", // caching is done by the Map above
  });
  if (!response.ok) throw new Error(`${source.name}: HTTP ${response.status}`);
  const items = parseFeed(await response.text(), source);
  // A page that is not a feed parses to nothing; count it as a failure.
  if (items.length === 0) throw new Error(`${source.name}: no items`);
  return items;
}

function sampleResponse(now: Date, failedSources: string[]): NewsResponse {
  return {
    mode: "sample",
    items: loadSampleNews(now),
    fetchedAt: now.toISOString(),
    failedSources,
  };
}

function newestFirst(items: NewsItem[]): NewsItem[] {
  return [...items].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/** Drops repeats: the same link (same id) or the same title from another feed. */
function dedupe(items: NewsItem[]): NewsItem[] {
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  return items.filter((item) => {
    const titleKey = item.title.toLowerCase();
    if (seenIds.has(item.id) || seenTitles.has(titleKey)) return false;
    seenIds.add(item.id);
    seenTitles.add(titleKey);
    return true;
  });
}
