import type { NewsCategory, TimeSlot } from "@/types";

export const CATEGORY_ORDER: NewsCategory[] = [
  "tech",
  "science",
  "business",
  "world",
  "sport",
  "culture",
  "health",
];

export const CATEGORY_LABELS: Record<NewsCategory, string> = {
  tech: "Технологии",
  science: "Наука",
  business: "Бизнес",
  world: "В мире",
  sport: "Спорт",
  culture: "Культура",
  health: "Здоровье",
};

export const SLOT_ORDER: TimeSlot[] = ["morning", "day", "evening"];

/** "Утро" */
export const SLOT_LABELS: Record<TimeSlot, string> = {
  morning: "Утро",
  day: "День",
  evening: "Вечер",
};

/** "утром" — for phrases like "Чаще получается вечером". */
export const SLOT_ADVERBS: Record<TimeSlot, string> = {
  morning: "утром",
  day: "днём",
  evening: "вечером",
};

export function categoryLabel(key: string): string {
  return CATEGORY_LABELS[key as NewsCategory] ?? key;
}
