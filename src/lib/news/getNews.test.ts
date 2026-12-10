import { afterEach, describe, expect, it, vi } from "vitest";
import { CATEGORY_ORDER } from "@/lib/labels";
import {
  clearNewsCache,
  getNews,
  MAX_ITEMS_PER_SOURCE,
  NEWS_CACHE_TTL_MS,
  NEWS_FALLBACK_TTL_MS,
} from "./getNews";
import { parseFeed } from "./parse";
import { loadSampleNews, SAMPLE_NEWEST_AGE_MS } from "./sample";
import { NEWS_SOURCES } from "./sources";

const NOW = new Date("2026-12-10T12:00:00Z");
const MINUTE = 60 * 1000;

interface FixtureItem {
  title: string;
  link: string;
  /** Minutes before NOW. */
  age: number;
}

function rss(items: FixtureItem[]): string {
  const body = items
    .map(
      (item) => `<item>
        <title>${item.title}</title>
        <link>${item.link}</link>
        <pubDate>${new Date(NOW.getTime() - item.age * MINUTE).toUTCString()}</pubDate>
      </item>`,
    )
    .join("");
  return `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${body}</channel></rss>`;
}

/** Fake fetch: answers with the given XML for known URLs and fails for the rest. */
function mockFetch(feeds: Record<string, string>) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const xml = feeds[String(input)];
    if (xml === undefined) throw new TypeError("fetch failed");
    return new Response(xml, { status: 200 });
  });
}

const habr = NEWS_SOURCES.find((source) => source.id === "habr")!;
const kommersant = NEWS_SOURCES.find((source) => source.id === "kommersant")!;

afterEach(() => {
  clearNewsCache();
});

describe("getNews", () => {
  it("returns the sample set with failed sources when every feed fails", async () => {
    const fetchImpl = mockFetch({});
    const result = await getNews({ now: NOW, fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(NEWS_SOURCES.length);
    expect(result.mode).toBe("sample");
    expect(result.failedSources).toEqual(NEWS_SOURCES.map((source) => source.name));
    expect(result.items.length).toBeGreaterThanOrEqual(30);
    expect(result.fetchedAt).toBe(NOW.toISOString());
  });

  it("returns live news when at least one feed works", async () => {
    const fetchImpl = mockFetch({
      [habr.url]: rss([
        { title: "Старая статья", link: "https://habr.com/1", age: 90 },
        { title: "Новая статья", link: "https://habr.com/2", age: 5 },
      ]),
    });
    const result = await getNews({ now: NOW, fetchImpl });

    expect(result.mode).toBe("live");
    expect(result.items.map((item) => item.title)).toEqual(["Новая статья", "Старая статья"]);
    expect(result.items[0]).toMatchObject({ source: "habr", sourceName: "Хабр" });
    expect(result.failedSources).toHaveLength(NEWS_SOURCES.length - 1);
    expect(result.failedSources).not.toContain("Хабр");
  });

  it("counts HTTP errors and non-feed pages as failed sources", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === habr.url) return new Response("<html>oops</html>", { status: 200 });
      if (String(input) === kommersant.url) {
        return new Response(rss([{ title: "Новость", link: "https://kommersant.ru/1", age: 1 }]));
      }
      return new Response("Server error", { status: 500 });
    });
    const result = await getNews({ now: NOW, fetchImpl });

    expect(result.mode).toBe("live");
    expect(result.items).toHaveLength(1);
    expect(result.failedSources).toContain("Хабр");
    expect(result.failedSources).not.toContain("Коммерсантъ");
  });

  it("keeps the newest items per source and removes duplicates", async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      title: `Статья ${i}`,
      link: `https://habr.com/${i}`,
      age: i,
    }));
    const fetchImpl = mockFetch({
      [habr.url]: rss(many),
      // Same title as on Habr: dropped as a duplicate.
      [kommersant.url]: rss([{ title: "Статья 0", link: "https://kommersant.ru/copy", age: 0 }]),
    });
    const result = await getNews({ now: NOW, fetchImpl });

    expect(result.items).toHaveLength(MAX_ITEMS_PER_SOURCE);
    expect(result.items[0].title).toBe("Статья 0");
    expect(result.items.at(-1)?.title).toBe(`Статья ${MAX_ITEMS_PER_SOURCE - 1}`);
    expect(new Set(result.items.map((item) => item.id)).size).toBe(result.items.length);
  });

  it("serves the cached result within the TTL and refetches after it", async () => {
    const fetchImpl = mockFetch({
      [habr.url]: rss([{ title: "Статья", link: "https://habr.com/1", age: 1 }]),
    });
    const first = await getNews({ now: NOW, fetchImpl });
    const cached = await getNews({
      now: new Date(NOW.getTime() + NEWS_CACHE_TTL_MS - MINUTE),
      fetchImpl,
    });

    expect(cached).toBe(first);
    expect(fetchImpl).toHaveBeenCalledTimes(NEWS_SOURCES.length);

    await getNews({ now: new Date(NOW.getTime() + NEWS_CACHE_TTL_MS + 1), fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(NEWS_SOURCES.length * 2);
  });

  it("keeps an offline fallback only briefly", async () => {
    const fetchImpl = mockFetch({});
    await getNews({ now: NOW, fetchImpl });
    await getNews({ now: new Date(NOW.getTime() + NEWS_FALLBACK_TTL_MS + 1), fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(NEWS_SOURCES.length * 2);
  });

  it("does not touch the network in sample mode", async () => {
    const fetchImpl = mockFetch({});
    const result = await getNews({ mode: "sample", now: NOW, fetchImpl });

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result.mode).toBe("sample");
    expect(result.failedSources).toEqual([]);
  });
});

describe("loadSampleNews", () => {
  const items = loadSampleNews(NOW);

  it("has 30–36 items with unique ids and known sources", () => {
    expect(items.length).toBeGreaterThanOrEqual(30);
    expect(items.length).toBeLessThanOrEqual(36);
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    const sources = new Map(NEWS_SOURCES.map((source) => [source.id, source.name]));
    for (const item of items) {
      expect(sources.get(item.source)).toBe(item.sourceName);
      expect(item.link).toContain("sample");
    }
  });

  it("covers every category at least 3 times", () => {
    for (const category of CATEGORY_ORDER) {
      const count = items.filter((item) => item.category === category).length;
      expect(count, category).toBeGreaterThanOrEqual(3);
    }
  });

  it("moves dates so the newest item is 20 minutes old and keeps the gaps", () => {
    const times = items.map((item) => Date.parse(item.publishedAt));
    expect(times[0]).toBe(NOW.getTime() - SAMPLE_NEWEST_AGE_MS);

    const later = loadSampleNews(new Date(NOW.getTime() + 60 * MINUTE));
    const gaps = (list: typeof items) =>
      list.slice(1).map((item, i) => Date.parse(list[i].publishedAt) - Date.parse(item.publishedAt));
    expect(gaps(later)).toEqual(gaps(items));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});

// Manual check against the real feeds: NEWS_LIVE=1 npx vitest run src/lib/news/getNews.test.ts
describe.runIf(process.env.NEWS_LIVE === "1")("live feeds", () => {
  it("every source answers with items", { timeout: 30_000 }, async () => {
    const rows = await Promise.all(
      NEWS_SOURCES.map(async (source) => {
        try {
          const response = await fetch(source.url, {
            headers: { "User-Agent": "habit-news/0.1 (RSS reader)" },
            signal: AbortSignal.timeout(10_000),
          });
          const items = parseFeed(await response.text(), source);
          const categories = [...new Set(items.map((item) => item.category))].join(",");
          return `${source.id}: HTTP ${response.status}, ${items.length} items [${categories}]`;
        } catch (error) {
          return `${source.id}: FAILED ${String(error)}`;
        }
      }),
    );
    console.log(rows.join("\n"));

    const result = await getNews({ mode: "live" });
    console.log(
      `getNews: mode=${result.mode}, items=${result.items.length}, failed=[${result.failedSources}]`,
    );
    console.log(JSON.stringify(result.items[0], null, 2));
    expect(result.mode).toBe("live");
  });
});
