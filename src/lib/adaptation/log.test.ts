import { describe, expect, it } from "vitest";
import type { AdaptationLogEntry, Habit, HabitSuggestion, NewsItem } from "@/types";
import { LOG_LIMIT } from "./config";
import { buildNewsLogEntries, buildSuggestionLogEntry, pushLog } from "./log";
import { applyNewsSignal, emptyCounts, emptyWeights } from "./news";

const TIME = new Date(2026, 11, 10, 20, 0).toISOString();

const item: NewsItem = {
  id: "n1",
  title: "Нейросеть научилась писать стихи",
  link: "https://example.com/n1",
  summary: "",
  source: "habr",
  sourceName: "Хабр",
  category: "tech",
  publishedAt: new Date(2026, 11, 10, 18, 0).toISOString(),
};

const habit: Habit = {
  id: "h1",
  name: "Бег",
  icon: "🏃",
  targetPerWeek: 3,
  preferredSlot: "morning",
  createdAt: new Date(2026, 9, 1, 9).toISOString(),
};

const goalDown: HabitSuggestion = {
  key: "h1:goal-down:2",
  habitId: "h1",
  type: "goal-down",
  current: 3,
  proposed: 2,
  text: "Снизить цель до 2 раз в неделю?",
  reason: "за 14 дн выполнено 1 из 6 (17%) — меньше 40%",
};

const slot: HabitSuggestion = {
  key: "h1:slot:evening",
  habitId: "h1",
  type: "slot",
  current: "morning",
  proposed: "evening",
  text: "Чаще получается вечером — перенести?",
  reason: "вечером 9 из 10 (90%), утром 2 из 7 (29%)",
};

function entry(id: string): AdaptationLogEntry {
  return {
    id,
    time: TIME,
    signal: "open",
    target: "category:tech",
    label: "Технологии",
    before: 1,
    after: 1.15,
    reason: "открыли новость «…»",
  };
}

describe("buildNewsLogEntries", () => {
  it("makes one entry per weight change", () => {
    const { changes } = applyNewsSignal(emptyWeights(), emptyCounts(), item, "open");
    const entries = buildNewsLogEntries(changes, "open", item, TIME);

    expect(entries.map((e) => e.target)).toEqual([
      "category:tech",
      "source:habr",
      "keyword:нейросеть",
      "keyword:научилась",
      "keyword:писать",
    ]);
    expect(entries[0]).toEqual({
      id: entries[0].id,
      time: TIME,
      signal: "open",
      target: "category:tech",
      label: "Технологии",
      before: 1,
      after: 1.15,
      reason: "открыли новость «Нейросеть научилась писать стихи»",
    });
    expect(entries[1]).toMatchObject({ label: "Хабр", before: 1, after: 1.1 });
    expect(entries[2]).toMatchObject({ label: "«нейросеть»", before: 0, after: 0.05 });
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
  });

  it("writes the reason for save and dismiss", () => {
    const save = applyNewsSignal(emptyWeights(), emptyCounts(), item, "save");
    const [saved] = buildNewsLogEntries(save.changes, "save", item, TIME);
    expect(saved).toMatchObject({
      signal: "save",
      reason: "сохранили новость «Нейросеть научилась писать стихи»",
    });

    const dismiss = applyNewsSignal(emptyWeights(), emptyCounts(), item, "dismiss");
    const [dismissed] = buildNewsLogEntries(dismiss.changes, "dismiss", item, TIME);
    expect(dismissed).toMatchObject({
      signal: "dismiss",
      before: 1,
      after: 0.8,
      reason: "«Не интересно»: «Нейросеть научилась писать стихи»",
    });
  });

  it("truncates long titles to 60 characters", () => {
    const long = { ...item, title: "Очень длинный заголовок новости ".repeat(4).trim() };
    const { changes } = applyNewsSignal(emptyWeights(), emptyCounts(), long, "open");
    const [first] = buildNewsLogEntries(changes, "open", long, TIME);
    const quoted = first.reason.slice("открыли новость «".length, -1);
    expect(quoted.length).toBeLessThanOrEqual(60);
    expect(quoted.endsWith("…")).toBe(true);
  });

  it("returns nothing without changes", () => {
    expect(buildNewsLogEntries([], "open", item, TIME)).toEqual([]);
  });
});

describe("buildSuggestionLogEntry", () => {
  it("logs an applied goal change", () => {
    expect(buildSuggestionLogEntry(goalDown, habit, true, TIME)).toEqual({
      id: `${TIME}:h1:goal-down:2`,
      time: TIME,
      signal: "suggestion-applied",
      target: "habit:h1:targetPerWeek",
      label: "🏃 Бег — цель в неделю",
      before: 3,
      after: 2,
      reason:
        "Снизить цель до 2 раз в неделю? — применили (за 14 дн выполнено 1 из 6 (17%) — меньше 40%)",
    });
  });

  it("logs a rejected goal change without changing the value", () => {
    const rejected = buildSuggestionLogEntry(goalDown, habit, false, TIME);
    expect(rejected).toMatchObject({ signal: "suggestion-rejected", before: 3, after: 3 });
    expect(rejected.reason).toContain("— отклонили (");
  });

  it("logs slots as labels", () => {
    expect(buildSuggestionLogEntry(slot, habit, true, TIME)).toMatchObject({
      signal: "suggestion-applied",
      target: "habit:h1:preferredSlot",
      label: "🏃 Бег — лучшее время",
      before: "Утро",
      after: "Вечер",
      reason: "Чаще получается вечером — перенести? — применили (вечером 9 из 10 (90%), утром 2 из 7 (29%))",
    });
    expect(buildSuggestionLogEntry(slot, habit, false, TIME)).toMatchObject({
      signal: "suggestion-rejected",
      before: "Утро",
      after: "Утро",
    });
  });
});

describe("pushLog", () => {
  it("puts new entries first in the given order", () => {
    const log = [entry("o1"), entry("o2"), entry("o3")];
    const result = pushLog(log, [entry("n1"), entry("n2")]);
    expect(result.map((e) => e.id)).toEqual(["n1", "n2", "o1", "o2", "o3"]);
    expect(log.map((e) => e.id)).toEqual(["o1", "o2", "o3"]);
  });

  it(`keeps at most ${LOG_LIMIT} entries, dropping the oldest`, () => {
    const log = Array.from({ length: LOG_LIMIT - 1 }, (_, i) => entry(`o${i}`));
    const result = pushLog(log, [entry("n1"), entry("n2"), entry("n3")]);
    expect(result).toHaveLength(LOG_LIMIT);
    expect(result.slice(0, 3).map((e) => e.id)).toEqual(["n1", "n2", "n3"]);
    expect(result[LOG_LIMIT - 1].id).toBe(`o${LOG_LIMIT - 4}`);
  });
});
