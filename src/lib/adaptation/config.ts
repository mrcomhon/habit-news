// All adaptation parameters in one place. The README describes exactly these numbers.

import type { NewsSignal, WeightKind } from "@/types";

/** Step of each signal for each kind of weight. */
export const NEWS_STEPS: Record<NewsSignal, Record<WeightKind, number>> = {
  open: { category: 0.15, source: 0.1, keyword: 0.05 },
  save: { category: 0.25, source: 0.1, keyword: 0.08 },
  dismiss: { category: -0.2, source: -0.1, keyword: -0.05 },
};

/** How many keywords of a title one signal changes. */
export const MAX_KEYWORDS_PER_SIGNAL = 3;

export const DEFAULT_WEIGHTS: Record<WeightKind, number> = {
  category: 1,
  source: 1,
  keyword: 0,
};

/** [min, max] for each kind of weight. */
export const WEIGHT_LIMITS: Record<WeightKind, [number, number]> = {
  category: [0.2, 3],
  source: [0.2, 3],
  keyword: [-0.5, 0.5],
};

/**
 * Diminishing step: step * 1 / (1 + n / DECAY_DIVISOR),
 * n — how many signals this category/source/keyword already got.
 */
export const DECAY_DIVISOR = 10;

/** freshness = 0.5 ^ (ageHours / FRESHNESS_HALF_LIFE_HOURS) */
export const FRESHNESS_HALF_LIFE_HOURS = 24;

/**
 * Diversity of the feed: after sorting by score, no more than this many news
 * of one category or of one source go in a row (greedy re-ordering).
 */
export const MAX_SAME_IN_ROW = 2;

/** Keyword extraction: words shorter than this are dropped. */
export const MIN_KEYWORD_LENGTH = 4;

export const HABIT_RULES = {
  /** A time slot needs at least this many marks to be a "best time" candidate. */
  bestSlotMinMarks: 5,
  /** Completion is measured over this many days. */
  windowDays: 14,
  /** Below this completion rate — suggest lowering the goal by one. */
  lowCompletion: 0.4,
  /** Above this completion rate… */
  highCompletion: 0.85,
  /** …with at least this many marks in the window — suggest raising the goal by one. */
  highCompletionMinMarks: 10,
  /** Goal suggestions start only when the habit is at least this old. */
  minHabitAgeDays: 7,
  /** A rejected suggestion is not shown again for this many days. */
  suggestionMuteDays: 7,
  minTargetPerWeek: 1,
  maxTargetPerWeek: 7,
};

/** The adaptation log keeps at most this many entries. */
export const LOG_LIMIT = 200;
