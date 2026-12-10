import { describe, expect, it } from "vitest";
import { getHabitSuggestions, isAtRisk, sortHabitsForToday } from "@/lib/adaptation/habits";
import { toDateKey } from "@/lib/date";
import { createDemoData } from "./demo";

describe("demo data", () => {
  const now = new Date(2026, 11, 10, 12, 0);
  const today = toDateKey(now);
  const { habits, checkins, events } = createDemoData(now);

  it("has 4 habits, 3 weeks of marks and some events", () => {
    expect(habits).toHaveLength(4);
    expect(new Set(checkins.map((c) => c.date)).size).toBeGreaterThanOrEqual(20);
    expect(checkins.some((c) => c.date === today)).toBe(false);
    expect(events.length).toBeGreaterThanOrEqual(4);
  });

  it("shows every kind of suggestion", () => {
    const types = habits.map((h) =>
      getHabitSuggestions(h, checkins, today, {}, now).map((s) => s.type),
    );
    expect(types).toEqual([["slot"], ["goal-down"], ["goal-up"], []]);
  });

  it("puts habits at risk of losing the streak first", () => {
    const water = habits[3];
    expect(isAtRisk(water, checkins, today)).toBe(true);
    const risk = sortHabitsForToday(habits, checkins, today).map((h) =>
      isAtRisk(h, checkins, today),
    );
    // Once a habit is not at risk, no habit after it is.
    expect(risk.indexOf(false) === -1 || !risk.slice(risk.indexOf(false)).includes(true)).toBe(true);
  });
});
