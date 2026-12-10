// News adaptation: weights, signals, score and its explanation. Pure functions only.
// Signatures are used by the store and UI.

import type {
  AdaptationCounts,
  AdaptationWeights,
  NewsItem,
  NewsSignal,
  SignalCounts,
  WeightKind,
} from "@/types";
import { formatAge, hoursBetween } from "@/lib/date";
import { formatWeight, plural } from "@/lib/format";
import { categoryLabel } from "@/lib/labels";
import {
  DECAY_DIVISOR,
  DEFAULT_WEIGHTS,
  FRESHNESS_HALF_LIFE_HOURS,
  MAX_KEYWORDS_PER_SIGNAL,
  MAX_SAME_IN_ROW,
  NEWS_STEPS,
  WEIGHT_LIMITS,
} from "./config";
import { extractKeywords } from "./keywords";

export interface WeightChange {
  kind: WeightKind;
  key: string;
  /** "Технологии", "Хабр", "«нейросеть»" */
  label: string;
  before: number;
  after: number;
}

export interface ScoreBreakdown {
  score: number;
  categoryWeight: number;
  sourceWeight: number;
  ageHours: number;
  freshness: number;
  /** Keywords of the title that have a non-zero weight. */
  keywords: { word: string; weight: number }[];
  keywordSum: number;
}

/** Set when the diversity rule moved a news item lower than its score place. */
export interface DiversityShift {
  /** Which run was full: of the same category or of the same source. */
  rule: "category" | "source";
  /** Place by score alone (1-based). */
  fromRank: number;
  /** Place after the re-ordering (1-based). */
  toRank: number;
}

export interface RankedNews {
  item: NewsItem;
  breakdown: ScoreBreakdown;
  shift?: DiversityShift;
}

/** How many keywords the «Почему здесь» line shows. */
const MAX_EXPLAINED_KEYWORDS = 3;

const round2 = (value: number) => Math.round(value * 100) / 100;

const clamp = (value: number, [min, max]: [number, number]) =>
  Math.min(max, Math.max(min, value));

/** "1.45", "−0.05": two decimals with a typographic minus. */
function signed(value: number): string {
  const text = formatWeight(Math.abs(value));
  return value < 0 && text !== "0.00" ? `−${text}` : text;
}

export function emptyWeights(): AdaptationWeights {
  return { category: {}, source: {}, keyword: {} };
}

export function emptyCounts(): AdaptationCounts {
  return { category: {}, source: {}, keyword: {} };
}

/** Current weight or the default one (1.0 for category/source, 0 for keyword). */
export function getWeight(weights: AdaptationWeights, kind: WeightKind, key: string): number {
  return weights[kind][key] ?? DEFAULT_WEIGHTS[kind];
}

/** Total signals (open + save + dismiss) of one category/source/keyword. */
export function signalCount(counts: AdaptationCounts, kind: WeightKind, key: string): number {
  const c = counts[kind][key];
  return c ? c.open + c.save + c.dismiss : 0;
}

/**
 * Applies one signal. Immutable: returns new weights and counts.
 * Changes category, source and up to MAX_KEYWORDS_PER_SIGNAL title keywords
 * by step * 1 / (1 + n / DECAY_DIVISOR), clamps to WEIGHT_LIMITS, rounds to 2 decimals.
 * Counts are incremented for every touched key. `changes` lists only weights
 * whose value actually changed.
 */
export function applyNewsSignal(
  weights: AdaptationWeights,
  counts: AdaptationCounts,
  item: NewsItem,
  signal: NewsSignal,
): { weights: AdaptationWeights; counts: AdaptationCounts; changes: WeightChange[] } {
  const nextWeights: AdaptationWeights = {
    category: { ...weights.category },
    source: { ...weights.source },
    keyword: { ...weights.keyword },
  };
  const nextCounts: AdaptationCounts = {
    category: { ...counts.category },
    source: { ...counts.source },
    keyword: { ...counts.keyword },
  };
  const changes: WeightChange[] = [];

  const touch = (kind: WeightKind, key: string, label: string) => {
    const before = getWeight(weights, kind, key);
    // n — signals this key got before the current one.
    const n = signalCount(counts, kind, key);
    const step = NEWS_STEPS[signal][kind] / (1 + n / DECAY_DIVISOR);
    const after = round2(clamp(before + step, WEIGHT_LIMITS[kind]));
    if (after !== before) {
      nextWeights[kind][key] = after;
      changes.push({ kind, key, label, before, after });
    }
    const prev: SignalCounts = counts[kind][key] ?? { open: 0, save: 0, dismiss: 0 };
    nextCounts[kind][key] = { ...prev, [signal]: prev[signal] + 1 };
  };

  touch("category", item.category, categoryLabel(item.category));
  touch("source", item.source, item.sourceName);
  for (const word of extractKeywords(item.title, MAX_KEYWORDS_PER_SIGNAL)) {
    touch("keyword", word, `«${word}»`);
  }

  return { weights: nextWeights, counts: nextCounts, changes };
}

/** 0.5 ^ (ageHours / FRESHNESS_HALF_LIFE_HOURS) */
export function freshness(ageHours: number): number {
  return Math.pow(0.5, Math.max(0, ageHours) / FRESHNESS_HALF_LIFE_HOURS);
}

/** score = wCategory * wSource * freshness(ageHours) + sum(keywordWeights) */
export function scoreNews(item: NewsItem, weights: AdaptationWeights, now: Date): ScoreBreakdown {
  const categoryWeight = getWeight(weights, "category", item.category);
  const sourceWeight = getWeight(weights, "source", item.source);
  const ageHours = hoursBetween(item.publishedAt, now);
  const fresh = freshness(ageHours);
  // All title keywords count here, not only the first MAX_KEYWORDS_PER_SIGNAL.
  const keywords = extractKeywords(item.title)
    .map((word) => ({ word, weight: getWeight(weights, "keyword", word) }))
    .filter((k) => k.weight !== 0);
  const keywordSum = round2(keywords.reduce((sum, k) => sum + k.weight, 0));
  return {
    score: categoryWeight * sourceWeight * fresh + keywordSum,
    categoryWeight,
    sourceWeight,
    ageHours,
    freshness: fresh,
    keywords,
    keywordSum,
  };
}

/** Sorted by score, highest first; equal scores — newer first. */
export function rankNews(items: NewsItem[], weights: AdaptationWeights, now: Date): RankedNews[] {
  return items
    .map((item) => ({ item, breakdown: scoreNews(item, weights, now) }))
    .sort(
      (a, b) =>
        b.breakdown.score - a.breakdown.score ||
        Date.parse(b.item.publishedAt) - Date.parse(a.item.publishedAt),
    );
}

/** "вы открыли 4 такие новости", "вы открыли 3, сохранили 1 и скрыли 2 такие новости". */
function signalsPhrase(c: SignalCounts | undefined): string {
  const parts: { verb: string; n: number }[] = [
    { verb: "открыли", n: c?.open ?? 0 },
    { verb: "сохранили", n: c?.save ?? 0 },
    { verb: "скрыли", n: c?.dismiss ?? 0 },
  ].filter((p) => p.n > 0);
  if (parts.length === 0) return "ваших сигналов пока нет";

  const texts = parts.map((p) => `${p.verb} ${p.n}`);
  const list =
    texts.length === 1 ? texts[0] : `${texts.slice(0, -1).join(", ")} и ${texts[texts.length - 1]}`;
  // The noun agrees with the nearest number: "…и скрыли 2 такие новости".
  const last = parts[parts.length - 1].n;
  return `вы ${list} ${plural(last, ["такую новость", "такие новости", "таких новостей"])}`;
}

function freshnessLabel(ageHours: number): string {
  if (ageHours < 6) return "свежая";
  if (ageHours < 24) return "за сутки";
  if (ageHours < 72) return "недавняя";
  return "старая";
}

/** "опущена с #2 на #4: не больше 2 подряд из одной категории" */
export function explainShift(shift: DiversityShift, item: NewsItem): string {
  const run =
    shift.rule === "category"
      ? `из категории «${categoryLabel(item.category)}»`
      : `из источника «${item.sourceName}»`;
  return `опущена с #${shift.fromRank} на #${shift.toRank}: подряд не больше ${MAX_SAME_IN_ROW} новостей ${run}`;
}

/**
 * The «Почему здесь» line, built from the same terms as the score:
 * "Технологии ×1.45 — вы открыли 4 такие новости · свежая, 2 ч назад".
 * If the diversity rule moved the item down, that is said at the end.
 */
export function explainScore(
  item: NewsItem,
  breakdown: ScoreBreakdown,
  counts: AdaptationCounts,
  shift?: DiversityShift,
): string {
  const parts: string[] = [];

  const category = `${categoryLabel(item.category)} ×${formatWeight(breakdown.categoryWeight)}`;
  parts.push(`${category} — ${signalsPhrase(counts.category[item.category])}`);

  if (breakdown.sourceWeight !== DEFAULT_WEIGHTS.source) {
    parts.push(`${item.sourceName} ×${formatWeight(breakdown.sourceWeight)}`);
  }

  if (breakdown.keywords.length > 0) {
    // The strongest keywords first.
    const shown = [...breakdown.keywords]
      .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
      .slice(0, MAX_EXPLAINED_KEYWORDS)
      .map((k) => `«${k.word}» ${k.weight > 0 ? "+" : ""}${signed(k.weight)}`);
    parts.push(`${shown.length === 1 ? "слово" : "слова"}: ${shown.join(", ")}`);
  }

  parts.push(`${freshnessLabel(breakdown.ageHours)}, ${formatAge(breakdown.ageHours)}`);
  if (shift) parts.push(explainShift(shift, item));
  return parts.join(" · ");
}

/** The formula with numbers: "1.45 × 1.00 × 0.92 + 0.10 = 1.43". */
export function formatScoreFormula(breakdown: ScoreBreakdown): string {
  const product = [breakdown.categoryWeight, breakdown.sourceWeight, breakdown.freshness]
    .map(formatWeight)
    .join(" × ");
  const sum = breakdown.keywordSum;
  const keywords = sum === 0 ? "" : ` ${sum > 0 ? "+" : "−"} ${formatWeight(Math.abs(sum))}`;
  return `${product}${keywords} = ${signed(breakdown.score)}`;
}
