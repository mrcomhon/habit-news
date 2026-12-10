import { describe, expect, it } from "vitest";
import type { AdaptationCounts, AdaptationWeights, NewsItem, NewsSignal } from "@/types";
import {
  applyNewsSignal,
  emptyCounts,
  emptyWeights,
  explainScore,
  formatScoreFormula,
  freshness,
  getWeight,
  rankNews,
  scoreNews,
  signalCount,
  type ScoreBreakdown,
} from "./news";

const NOW = new Date(2026, 11, 10, 20, 0);
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();

function makeItem(overrides: Partial<NewsItem> = {}): NewsItem {
  return {
    id: "n1",
    // Keywords: нейросеть, научилась, писать, стихи.
    title: "Нейросеть научилась писать стихи",
    link: "https://example.com/n1",
    summary: "",
    source: "habr",
    sourceName: "Хабр",
    category: "tech",
    publishedAt: hoursAgo(2),
    ...overrides,
  };
}

function makeWeights(partial: Partial<AdaptationWeights> = {}): AdaptationWeights {
  return { ...emptyWeights(), ...partial };
}

function makeCounts(partial: Partial<AdaptationCounts> = {}): AdaptationCounts {
  return { ...emptyCounts(), ...partial };
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function applyMany(item: NewsItem, signal: NewsSignal, times: number) {
  let weights = emptyWeights();
  let counts = emptyCounts();
  for (let i = 0; i < times; i++) {
    ({ weights, counts } = applyNewsSignal(weights, counts, item, signal));
  }
  return { weights, counts };
}

describe("getWeight and signalCount", () => {
  it("returns defaults for missing keys", () => {
    const weights = emptyWeights();
    expect(getWeight(weights, "category", "tech")).toBe(1);
    expect(getWeight(weights, "source", "habr")).toBe(1);
    expect(getWeight(weights, "keyword", "нейросеть")).toBe(0);
  });

  it("returns stored weights", () => {
    const weights = makeWeights({ category: { tech: 1.45 }, keyword: { рынок: -0.1 } });
    expect(getWeight(weights, "category", "tech")).toBe(1.45);
    expect(getWeight(weights, "keyword", "рынок")).toBe(-0.1);
  });

  it("sums all kinds of signals", () => {
    const counts = makeCounts({ category: { tech: { open: 3, save: 1, dismiss: 2 } } });
    expect(signalCount(counts, "category", "tech")).toBe(6);
    expect(signalCount(counts, "category", "sport")).toBe(0);
  });
});

describe("applyNewsSignal", () => {
  it("first open gives exactly +0.15 / +0.10 / +0.05 to three keywords", () => {
    const { weights, changes } = applyNewsSignal(emptyWeights(), emptyCounts(), makeItem(), "open");
    expect(weights.category).toEqual({ tech: 1.15 });
    expect(weights.source).toEqual({ habr: 1.1 });
    // Only the first MAX_KEYWORDS_PER_SIGNAL keywords: "стихи" is not touched.
    expect(weights.keyword).toEqual({ нейросеть: 0.05, научилась: 0.05, писать: 0.05 });
    expect(changes).toEqual([
      { kind: "category", key: "tech", label: "Технологии", before: 1, after: 1.15 },
      { kind: "source", key: "habr", label: "Хабр", before: 1, after: 1.1 },
      { kind: "keyword", key: "нейросеть", label: "«нейросеть»", before: 0, after: 0.05 },
      { kind: "keyword", key: "научилась", label: "«научилась»", before: 0, after: 0.05 },
      { kind: "keyword", key: "писать", label: "«писать»", before: 0, after: 0.05 },
    ]);
  });

  it("first save gives +0.25 / +0.10 / +0.08", () => {
    const { weights } = applyNewsSignal(emptyWeights(), emptyCounts(), makeItem(), "save");
    expect(weights.category.tech).toBe(1.25);
    expect(weights.source.habr).toBe(1.1);
    expect(weights.keyword.нейросеть).toBe(0.08);
  });

  it("dismiss lowers the weights and lists every change", () => {
    const { weights, changes } = applyNewsSignal(
      emptyWeights(),
      emptyCounts(),
      makeItem(),
      "dismiss",
    );
    expect(weights.category.tech).toBe(0.8);
    expect(weights.source.habr).toBe(0.9);
    expect(weights.keyword.писать).toBe(-0.05);
    expect(changes.map((c) => [c.kind, c.key, c.before, c.after])).toEqual([
      ["category", "tech", 1, 0.8],
      ["source", "habr", 1, 0.9],
      ["keyword", "нейросеть", 0, -0.05],
      ["keyword", "научилась", 0, -0.05],
      ["keyword", "писать", 0, -0.05],
    ]);
  });

  it("halves the step after 10 earlier signals", () => {
    const counts = makeCounts({
      category: { tech: { open: 6, save: 2, dismiss: 2 } },
      source: { habr: { open: 10, save: 0, dismiss: 0 } },
    });
    const { weights } = applyNewsSignal(emptyWeights(), counts, makeItem(), "dismiss");
    expect(weights.category.tech).toBe(0.9); // -0.20 / 2
    expect(weights.source.habr).toBe(0.95); // -0.10 / 2
    expect(weights.keyword.нейросеть).toBe(-0.05); // keywords have no signals yet
  });

  it("quarters the step after 30 earlier signals", () => {
    const counts = makeCounts({ category: { tech: { open: 30, save: 0, dismiss: 0 } } });
    const { weights } = applyNewsSignal(emptyWeights(), counts, makeItem(), "open");
    expect(weights.category.tech).toBe(1.04); // 1 + 0.15 / 4 = 1.0375
  });

  it("the second open of the same category gives a smaller step", () => {
    const { weights } = applyMany(makeItem(), "open", 2);
    expect(weights.category.tech).toBe(1.29); // 1.15 + 0.15 / 1.1
    expect(weights.source.habr).toBe(1.19); // 1.10 + 0.10 / 1.1
  });

  it("clamps at the upper limits", () => {
    const weights = makeWeights({
      category: { tech: 2.95 },
      source: { habr: 2.98 },
      keyword: { нейросеть: 0.48 },
    });
    const result = applyNewsSignal(weights, emptyCounts(), makeItem(), "save");
    expect(result.weights.category.tech).toBe(3);
    expect(result.weights.source.habr).toBe(3);
    expect(result.weights.keyword.нейросеть).toBe(0.5);
  });

  it("clamps at the lower limits", () => {
    const weights = makeWeights({
      category: { tech: 0.3 },
      source: { habr: 0.25 },
      keyword: { нейросеть: -0.48 },
    });
    const result = applyNewsSignal(weights, emptyCounts(), makeItem(), "dismiss");
    expect(result.weights.category.tech).toBe(0.2);
    expect(result.weights.source.habr).toBe(0.2);
    expect(result.weights.keyword.нейросеть).toBe(-0.5);
  });

  it("does not list a weight already at the limit, but still counts the signal", () => {
    const weights = makeWeights({ category: { tech: 3 }, keyword: { нейросеть: 0.5 } });
    const result = applyNewsSignal(weights, emptyCounts(), makeItem(), "open");
    expect(result.weights.category.tech).toBe(3);
    expect(result.changes.map((c) => `${c.kind}:${c.key}`)).toEqual([
      "source:habr",
      "keyword:научилась",
      "keyword:писать",
    ]);
    expect(result.counts.category.tech).toEqual({ open: 1, save: 0, dismiss: 0 });
    expect(result.counts.keyword.нейросеть).toEqual({ open: 1, save: 0, dismiss: 0 });
  });

  it("increments counts of every touched key and keeps the others", () => {
    const item = makeItem();
    let weights = emptyWeights();
    let counts = makeCounts({ category: { sport: { open: 3, save: 0, dismiss: 1 } } });
    for (const signal of ["open", "save", "dismiss"] as const) {
      ({ weights, counts } = applyNewsSignal(weights, counts, item, signal));
    }
    const once = { open: 1, save: 1, dismiss: 1 };
    expect(counts.category).toEqual({ sport: { open: 3, save: 0, dismiss: 1 }, tech: once });
    expect(counts.source).toEqual({ habr: once });
    expect(counts.keyword).toEqual({ нейросеть: once, научилась: once, писать: once });
  });

  it("does not mutate its input", () => {
    const weights = makeWeights({ category: { tech: 1.3 }, keyword: { нейросеть: 0.1 } });
    const counts = makeCounts({ category: { tech: { open: 2, save: 0, dismiss: 0 } } });
    const weightsCopy = structuredClone(weights);
    const countsCopy = structuredClone(counts);

    // Frozen input: any write would throw in strict mode.
    const result = applyNewsSignal(deepFreeze(weights), deepFreeze(counts), makeItem(), "save");

    expect(weights).toEqual(weightsCopy);
    expect(counts).toEqual(countsCopy);
    expect(result.weights.category).not.toBe(weights.category);
    expect(result.counts.category.tech).toEqual({ open: 2, save: 1, dismiss: 0 });
  });
});

describe("freshness", () => {
  it("halves every 24 hours", () => {
    expect(freshness(0)).toBe(1);
    expect(freshness(24)).toBe(0.5);
    expect(freshness(48)).toBe(0.25);
    expect(freshness(12)).toBeCloseTo(Math.SQRT1_2, 10);
  });
});

describe("scoreNews", () => {
  it("multiplies weights by freshness and adds keyword weights of all title keywords", () => {
    // Keywords: нейросеть, научилась, писать, рынка — "рынка" is the 4th one.
    const item = makeItem({
      title: "Нейросеть научилась писать код для рынка",
      publishedAt: hoursAgo(12),
    });
    const weights = makeWeights({
      category: { tech: 1.45 },
      source: { habr: 1.2 },
      keyword: { нейросеть: 0.1, писать: 0, рынка: -0.05 },
    });
    const b = scoreNews(item, weights, NOW);
    expect(b.categoryWeight).toBe(1.45);
    expect(b.sourceWeight).toBe(1.2);
    expect(b.ageHours).toBe(12);
    expect(b.freshness).toBeCloseTo(0.7071, 4);
    expect(b.keywords).toEqual([
      { word: "нейросеть", weight: 0.1 },
      { word: "рынка", weight: -0.05 },
    ]);
    expect(b.keywordSum).toBe(0.05);
    expect(b.score).toBeCloseTo(1.45 * 1.2 * Math.SQRT1_2 + 0.05, 10);
  });

  it("uses default weights and never a negative age", () => {
    const b = scoreNews(makeItem({ publishedAt: hoursAgo(-3) }), emptyWeights(), NOW);
    expect(b.ageHours).toBe(0);
    expect(b.score).toBe(1);
    expect(b.keywords).toEqual([]);
    expect(b.keywordSum).toBe(0);
  });
});

describe("rankNews", () => {
  const techOld = makeItem({ id: "tech", publishedAt: hoursAgo(10) });
  const sportFresh = makeItem({
    id: "sport",
    title: "Футбольный клуб выиграл кубок",
    category: "sport",
    source: "sports",
    sourceName: "Спорт-Экспресс",
    publishedAt: hoursAgo(2),
  });

  it("puts fresher news first when weights are equal", () => {
    const ranked = rankNews([techOld, sportFresh], emptyWeights(), NOW);
    expect(ranked.map((r) => r.item.id)).toEqual(["sport", "tech"]);
  });

  it("changes the order after signals", () => {
    const { weights } = applyMany(techOld, "open", 5);
    const ranked = rankNews([sportFresh, techOld], weights, NOW);
    expect(ranked.map((r) => r.item.id)).toEqual(["tech", "sport"]);
    expect(ranked[0].breakdown.score).toBeGreaterThan(ranked[1].breakdown.score);
  });

  it("sorts equal scores newer first", () => {
    // 2.00 × 1.00 × 0.5 (24 h) = 1.00 × 1.00 × 1 (0 h)
    const older = makeItem({ id: "older", title: "Учёные", publishedAt: hoursAgo(24) });
    const newer = makeItem({
      id: "newer",
      title: "Матч",
      category: "sport",
      publishedAt: hoursAgo(0),
    });
    const weights = makeWeights({ category: { tech: 2 } });
    const ranked = rankNews([older, newer], weights, NOW);
    expect(ranked[0].breakdown.score).toBe(ranked[1].breakdown.score);
    expect(ranked.map((r) => r.item.id)).toEqual(["newer", "older"]);
  });
});

describe("explainScore", () => {
  const explain = (item: NewsItem, weights: AdaptationWeights, counts: AdaptationCounts) =>
    explainScore(item, scoreNews(item, weights, NOW), counts);

  it("builds the example line", () => {
    const item = makeItem({ title: "Матч" });
    const weights = makeWeights({ category: { tech: 1.45 } });
    const counts = makeCounts({ category: { tech: { open: 4, save: 0, dismiss: 0 } } });
    expect(explain(item, weights, counts)).toBe(
      "Технологии ×1.45 — вы открыли 4 такие новости · свежая, 2 ч назад",
    );
  });

  it("uses Russian plural forms", () => {
    const item = makeItem({ title: "Матч" });
    const line = (n: number) =>
      explain(item, emptyWeights(), makeCounts({ category: { tech: { open: n, save: 0, dismiss: 0 } } }));
    expect(line(1)).toContain("вы открыли 1 такую новость");
    expect(line(5)).toContain("вы открыли 5 таких новостей");
    expect(line(22)).toContain("вы открыли 22 такие новости");
  });

  it("combines several kinds of signals", () => {
    const item = makeItem({ title: "Матч" });
    const mixed = makeCounts({ category: { tech: { open: 3, save: 1, dismiss: 2 } } });
    expect(explain(item, emptyWeights(), mixed)).toContain(
      "вы открыли 3, сохранили 1 и скрыли 2 такие новости",
    );
    const two = makeCounts({ category: { tech: { open: 2, save: 1, dismiss: 0 } } });
    expect(explain(item, emptyWeights(), two)).toContain("вы открыли 2 и сохранили 1 такую новость");
    const dismissed = makeCounts({ category: { tech: { open: 0, save: 0, dismiss: 5 } } });
    expect(explain(item, emptyWeights(), dismissed)).toContain("вы скрыли 5 таких новостей");
  });

  it("says so when there are no signals", () => {
    const item = makeItem({ title: "Матч" });
    expect(explain(item, emptyWeights(), emptyCounts())).toBe(
      "Технологии ×1.00 — ваших сигналов пока нет · свежая, 2 ч назад",
    );
  });

  it("adds source and keyword parts after one open", () => {
    const item = makeItem();
    const { weights, counts } = applyMany(item, "open", 1);
    expect(explain(item, weights, counts)).toBe(
      "Технологии ×1.15 — вы открыли 1 такую новость · Хабр ×1.10 · " +
        "слова: «нейросеть» +0.05, «научилась» +0.05, «писать» +0.05 · свежая, 2 ч назад",
    );
  });

  it("shows at most three keywords, the strongest first, with signs", () => {
    const item = makeItem({ title: "Нейросеть научилась писать стихи" });
    const weights = makeWeights({
      keyword: { нейросеть: 0.05, научилась: -0.3, писать: 0.1, стихи: 0.2 },
    });
    expect(explain(item, weights, emptyCounts())).toContain(
      "слова: «научилась» −0.30, «стихи» +0.20, «писать» +0.10 ·",
    );
  });

  it("uses the singular for one keyword and skips a default source", () => {
    const item = makeItem();
    const line = explain(item, makeWeights({ keyword: { стихи: -0.1 } }), emptyCounts());
    expect(line).toContain("· слово: «стихи» −0.10 ·");
    expect(line).not.toContain("Хабр");
  });

  it("describes the age", () => {
    const at = (h: number) => explain(makeItem({ publishedAt: hoursAgo(h) }), emptyWeights(), emptyCounts());
    expect(at(10)).toContain("за сутки, 10 ч назад");
    expect(at(30)).toContain("недавняя, 30 ч назад");
    expect(at(100)).toContain("старая, 4 дн назад");
  });
});

describe("formatScoreFormula", () => {
  const breakdown = (partial: Partial<ScoreBreakdown>): ScoreBreakdown => ({
    score: 0,
    categoryWeight: 1,
    sourceWeight: 1,
    ageHours: 0,
    freshness: 1,
    keywords: [],
    keywordSum: 0,
    ...partial,
  });

  it("shows the formula with a positive keyword sum", () => {
    const b = breakdown({ categoryWeight: 1.45, freshness: 0.92, keywordSum: 0.1, score: 1.434 });
    expect(formatScoreFormula(b)).toBe("1.45 × 1.00 × 0.92 + 0.10 = 1.43");
  });

  it("shows a negative keyword sum with a minus", () => {
    const b = breakdown({ freshness: 0.5, keywordSum: -0.05, score: 0.45 });
    expect(formatScoreFormula(b)).toBe("1.00 × 1.00 × 0.50 − 0.05 = 0.45");
  });

  it("omits a zero keyword sum", () => {
    const b = breakdown({ categoryWeight: 1.2, sourceWeight: 0.9, score: 1.08 });
    expect(formatScoreFormula(b)).toBe("1.20 × 0.90 × 1.00 = 1.08");
  });

  it("formats a negative score", () => {
    const b = breakdown({
      categoryWeight: 0.2,
      sourceWeight: 0.2,
      freshness: 0.1,
      keywordSum: -0.5,
      score: -0.496,
    });
    expect(formatScoreFormula(b)).toBe("0.20 × 0.20 × 0.10 − 0.50 = −0.50");
  });

  it("matches scoreNews output", () => {
    const item = makeItem({ title: "Матч", publishedAt: hoursAgo(24) });
    const b = scoreNews(item, makeWeights({ category: { tech: 1.5 } }), NOW);
    expect(formatScoreFormula(b)).toBe("1.50 × 1.00 × 0.50 = 0.75");
  });
});
