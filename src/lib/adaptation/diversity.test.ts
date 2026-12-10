import { describe, expect, it } from "vitest";
import { loadSampleNews } from "@/lib/news/sample";
import type { NewsCategory, NewsItem } from "@/types";
import { diversifyNews } from "./diversity";
import {
  applyNewsSignal,
  emptyCounts,
  emptyWeights,
  explainScore,
  rankNews,
  type RankedNews,
} from "./news";

/** Ranked list in the given order; score goes down by 0.1 per place. */
function ranked(rows: [NewsCategory, string][]): RankedNews[] {
  return rows.map(([category, source], i) => {
    const item: NewsItem = {
      id: `n${i + 1}`,
      title: `Новость ${i + 1}`,
      link: `https://example.com/${i + 1}`,
      summary: "",
      source,
      sourceName: source,
      category,
      publishedAt: "2026-12-10T10:00:00.000Z",
    };
    const score = 10 - i * 0.1;
    return {
      item,
      breakdown: {
        score,
        categoryWeight: 1,
        sourceWeight: 1,
        ageHours: 1,
        freshness: 1,
        keywords: [],
        keywordSum: 0,
      },
    };
  });
}

/** Longest run of equal values. */
function longestRun(values: string[]): number {
  let best = 0;
  let run = 0;
  values.forEach((v, i) => {
    run = i > 0 && values[i - 1] === v ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

const ids = (list: RankedNews[]) => list.map((r) => r.item.id);

describe("diversifyNews", () => {
  it("keeps the score order when the feed is already varied", () => {
    const input = ranked([
      ["sport", "a"],
      ["tech", "b"],
      ["sport", "a"],
      ["tech", "b"],
    ]);
    const result = diversifyNews(input);
    expect(ids(result)).toEqual(["n1", "n2", "n3", "n4"]);
    expect(result.every((r) => r.shift === undefined)).toBe(true);
  });

  it("allows at most 2 in a row of one category and moves the third down", () => {
    const input = ranked([
      ["sport", "a"],
      ["sport", "b"],
      ["sport", "c"],
      ["tech", "d"],
      ["world", "e"],
    ]);
    const result = diversifyNews(input);
    expect(ids(result)).toEqual(["n1", "n2", "n4", "n3", "n5"]);
    expect(result[3].shift).toEqual({ rule: "category", fromRank: 3, toRank: 4 });
  });

  it("allows at most 2 in a row of one source", () => {
    const input = ranked([
      ["sport", "champ"],
      ["tech", "champ"],
      ["world", "champ"],
      ["science", "habr"],
    ]);
    const result = diversifyNews(input);
    expect(ids(result)).toEqual(["n1", "n2", "n4", "n3"]);
    expect(result[3].shift).toEqual({ rule: "source", fromRank: 3, toRank: 4 });
  });

  it("keeps the source rule when only one category is left (category filter)", () => {
    const input = ranked([
      ["sport", "a"],
      ["sport", "a"],
      ["sport", "a"],
      ["sport", "b"],
      ["sport", "b"],
    ]);
    const result = diversifyNews(input);
    expect(ids(result)).toEqual(["n1", "n2", "n4", "n3", "n5"]);
    expect(longestRun(result.map((r) => r.item.source))).toBeLessThanOrEqual(2);
  });

  it("never loses or duplicates items and does not change the input", () => {
    const input = ranked([
      ["sport", "a"],
      ["sport", "a"],
      ["sport", "a"],
      ["sport", "a"],
      ["tech", "b"],
    ]);
    const before = JSON.stringify(input);
    const result = diversifyNews(input);
    expect([...ids(result)].sort()).toEqual([...ids(input)].sort());
    expect(JSON.stringify(input)).toBe(before);
  });

  it("explains the shift in «Почему здесь»", () => {
    const result = diversifyNews(
      ranked([
        ["sport", "a"],
        ["sport", "b"],
        ["sport", "c"],
        ["tech", "d"],
      ]),
    );
    const moved = result.find((r) => r.shift)!;
    const text = explainScore(moved.item, moved.breakdown, emptyCounts(), moved.shift);
    expect(text).toContain("опущена с #3 на #4");
    expect(text).toContain("подряд не больше 2 новостей из категории «Спорт»");
  });
});

describe("diversity on the real sample feed", () => {
  const now = new Date(2026, 11, 10, 20, 0);
  const items = loadSampleNews(now);
  const top = (list: RankedNews[], n: number) => list.slice(0, n).map((r) => r.item);

  it("the initial feed has no 3 in a row of one category or source", () => {
    const feed = diversifyNews(rankNews(items, emptyWeights(), now));
    const first = top(feed, 12);
    expect(longestRun(first.map((n) => n.category))).toBeLessThanOrEqual(2);
    expect(longestRun(first.map((n) => n.source))).toBeLessThanOrEqual(2);
  });

  it("one «Сохранить» does not paint the top of the feed in one category", () => {
    const start = rankNews(items, emptyWeights(), now);
    const saved = start.find((r) => r.item.category === "sport")!.item;
    const { weights } = applyNewsSignal(emptyWeights(), emptyCounts(), saved, "save");

    const byScoreOnly = top(rankNews(items, weights, now), 9);
    const feed = top(diversifyNews(rankNews(items, weights, now)), 9);

    // Without the rule the saved category takes the top; with it the top stays varied.
    expect(longestRun(byScoreOnly.map((n) => n.category))).toBeGreaterThan(2);
    expect(longestRun(feed.map((n) => n.category))).toBeLessThanOrEqual(2);
    expect(new Set(feed.map((n) => n.category)).size).toBeGreaterThanOrEqual(3);
  });
});
