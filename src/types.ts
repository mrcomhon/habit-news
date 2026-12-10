// Shared domain types. Everything that goes to localStorage is described here.

export type TimeSlot = "morning" | "day" | "evening";

export type CheckinStatus = "done" | "skipped";

export type NewsCategory =
  | "tech"
  | "science"
  | "business"
  | "world"
  | "sport"
  | "culture"
  | "health";

export type NewsSignal = "open" | "save" | "dismiss";

export type WeightKind = "category" | "source" | "keyword";

export interface Habit {
  id: string;
  name: string;
  /** Emoji shown next to the name. */
  icon: string;
  /** Goal: how many times a week (1..7). */
  targetPerWeek: number;
  preferredSlot: TimeSlot;
  /** ISO timestamp. */
  createdAt: string;
}

export interface Checkin {
  id: string;
  habitId: string;
  /** Local calendar day, YYYY-MM-DD. One check-in per habit per day. */
  date: string;
  status: CheckinStatus;
  /** ISO timestamp of the click. */
  markedAt: string;
  /**
   * Time of day when the habit was marked. Backdated marks from the calendar
   * get null: we do not know when the habit was really done, so they do not
   * affect the "best time" suggestion.
   */
  slot: TimeSlot | null;
}

export interface CalendarEvent {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** "HH:mm" or "" for an all-day event. */
  time: string;
  title: string;
  note: string;
}

export interface NewsItem {
  /** Stable id derived from the link. */
  id: string;
  title: string;
  link: string;
  summary: string;
  /** Source id, e.g. "habr". */
  source: string;
  /** Human-readable source name, e.g. "Хабр". */
  sourceName: string;
  category: NewsCategory;
  /** ISO timestamp. */
  publishedAt: string;
}

export interface NewsResponse {
  mode: "live" | "sample";
  items: NewsItem[];
  /** ISO timestamp of the moment the feeds were read. */
  fetchedAt: string;
  /** Names of feeds that did not respond (live mode). */
  failedSources: string[];
}

export interface SignalCounts {
  open: number;
  save: number;
  dismiss: number;
}

/** A missing key means the default weight (1.0 for category/source, 0 for keyword). */
export interface AdaptationWeights {
  category: Record<string, number>;
  source: Record<string, number>;
  keyword: Record<string, number>;
}

/** How many signals each category/source/keyword got. Used for the diminishing step. */
export interface AdaptationCounts {
  category: Record<string, SignalCounts>;
  source: Record<string, SignalCounts>;
  keyword: Record<string, SignalCounts>;
}

export type HabitSuggestionType = "slot" | "goal-down" | "goal-up";

export interface HabitSuggestion {
  /** `${habitId}:${type}:${proposed}` — used to remember rejected suggestions. */
  key: string;
  habitId: string;
  type: HabitSuggestionType;
  current: number | TimeSlot;
  proposed: number | TimeSlot;
  /** Short call to action, e.g. "Чаще получается вечером — перенести?" */
  text: string;
  /** Data behind it, e.g. "вечером 9 из 10 (90%), утром 2 из 7 (29%)". */
  reason: string;
}

export type LogSignal = NewsSignal | "suggestion-applied" | "suggestion-rejected";

export interface AdaptationLogEntry {
  id: string;
  /** ISO timestamp. */
  time: string;
  signal: LogSignal;
  /**
   * What changed: "category:tech", "source:habr", "keyword:нейросеть",
   * "habit:<id>:targetPerWeek", "habit:<id>:preferredSlot".
   */
  target: string;
  /** Human label of the target: "Технологии", "Хабр", "«нейросеть»", "Бег — цель в неделю". */
  label: string;
  before: number | string;
  after: number | string;
  /** Why: "открыли новость «…»". */
  reason: string;
}

export interface AdaptationState {
  weights: AdaptationWeights;
  counts: AdaptationCounts;
  /** Newest first, at most LOG_LIMIT entries. */
  log: AdaptationLogEntry[];
  /** Suggestion key → ISO time when the user rejected it. */
  dismissedSuggestions: Record<string, string>;
}

export interface NewsPersisted {
  /** Full items: the live feed changes, saved news must survive that. */
  saved: NewsItem[];
  /** Ids of news hidden with «Не интересно». */
  hidden: string[];
}

/** The object stored in localStorage under STORAGE_KEY. */
export interface PersistedState {
  version: number;
  habits: Habit[];
  checkins: Checkin[];
  events: CalendarEvent[];
  news: NewsPersisted;
  adaptation: AdaptationState;
}
