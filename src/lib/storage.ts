// The only place that talks to localStorage. Knows the schema version and how
// to migrate older saved data, so the rest of the app always gets PersistedState.

import { emptyCounts, emptyWeights } from "@/lib/adaptation/news";
import type { AdaptationState, Checkin, PersistedState } from "@/types";

export const STORAGE_KEY = "habit-news:v1";
export const THEME_KEY = "habit-news:theme";
export const SCHEMA_VERSION = 1;

/** Hidden news ids are capped so the list does not grow forever. */
const HIDDEN_LIMIT = 500;

export function createEmptyAdaptation(): AdaptationState {
  return {
    weights: emptyWeights(),
    counts: emptyCounts(),
    log: [],
    dismissedSuggestions: {},
  };
}

export function createEmptyState(): PersistedState {
  return {
    version: SCHEMA_VERSION,
    habits: [],
    checkins: [],
    events: [],
    news: { saved: [], hidden: [] },
    adaptation: createEmptyAdaptation(),
  };
}

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asArray = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

/**
 * Version 0 is the early format without the `version` field: check-ins had no
 * `slot`, and news/adaptation lived at the top level. Shows how a migration works.
 */
function migrateV0toV1(raw: Raw): Raw {
  const checkins = asArray<Raw>(raw.checkins).map((c) => ({
    ...c,
    markedAt: typeof c.markedAt === "string" ? c.markedAt : new Date().toISOString(),
    slot: c.slot ?? null,
  }));
  return {
    version: 1,
    habits: raw.habits,
    checkins,
    events: raw.events,
    news: { saved: raw.saved, hidden: raw.hidden },
    adaptation: raw.adaptation,
  };
}

const MIGRATIONS: Record<number, (raw: Raw) => Raw> = {
  0: migrateV0toV1,
};

/** Fills missing parts with defaults so a half-broken object cannot crash the UI. */
function normalize(raw: Raw): PersistedState {
  const empty = createEmptyState();
  const news = isObject(raw.news) ? raw.news : {};
  const adaptation = isObject(raw.adaptation) ? raw.adaptation : {};
  const weights = isObject(adaptation.weights) ? adaptation.weights : {};
  const counts = isObject(adaptation.counts) ? adaptation.counts : {};

  return {
    version: SCHEMA_VERSION,
    habits: asArray(raw.habits),
    checkins: asArray<Checkin>(raw.checkins),
    events: asArray(raw.events),
    news: {
      saved: asArray(news.saved),
      hidden: asArray<string>(news.hidden).slice(-HIDDEN_LIMIT),
    },
    adaptation: {
      weights: {
        category: isObject(weights.category) ? (weights.category as Record<string, number>) : {},
        source: isObject(weights.source) ? (weights.source as Record<string, number>) : {},
        keyword: isObject(weights.keyword) ? (weights.keyword as Record<string, number>) : {},
      },
      counts: {
        ...empty.adaptation.counts,
        ...(counts as Partial<AdaptationState["counts"]>),
      },
      log: asArray(adaptation.log),
      dismissedSuggestions: isObject(adaptation.dismissedSuggestions)
        ? (adaptation.dismissedSuggestions as Record<string, string>)
        : {},
    },
  };
}

/**
 * Brings any saved object to the current schema. Returns null for data that is
 * not ours at all or comes from a newer version of the app.
 */
export function migrate(input: unknown): PersistedState | null {
  if (!isObject(input)) return null;
  let raw = input;
  let version = typeof raw.version === "number" ? raw.version : 0;
  if (version > SCHEMA_VERSION) return null;
  if (version === 0 && !("habits" in raw) && !("checkins" in raw)) return null;

  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return null;
    raw = step(raw);
    version += 1;
  }
  return normalize(raw);
}

export function loadState(): PersistedState | null {
  if (typeof window === "undefined") return null;
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    return text ? migrate(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

export function saveState(state: PersistedState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage is full or disabled (private mode). The app keeps working in memory.
  }
}

export function clearState(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function serializeState(state: PersistedState): string {
  return JSON.stringify(state, null, 2);
}

export type ImportResult = { ok: true; state: PersistedState } | { ok: false; error: string };

/** Parses an exported JSON file. Used by «Импорт». */
export function parseImport(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "Файл не похож на JSON" };
  }
  const state = migrate(data);
  if (!state) {
    return { ok: false, error: "Это не выгрузка «Мой день» или версия новее приложения" };
  }
  return { ok: true, state };
}
