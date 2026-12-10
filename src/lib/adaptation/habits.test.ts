import { describe, expect, it } from "vitest";
import type { Checkin, CheckinStatus, Habit, TimeSlot } from "@/types";
import { addDays, parseDateKey } from "@/lib/date";
import {
  getBestSlot,
  getCompletion,
  getHabitSuggestions,
  getSlotStats,
  getStreak,
  isAtRisk,
  sortHabitsForToday,
} from "./habits";

const TODAY = "2026-12-10"; // Thursday; the week started on Monday 2026-12-07
const NOW = new Date(2026, 11, 10, 20, 0);
const day = (offset: number) => addDays(TODAY, offset);

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: "h1",
    name: "Бег",
    icon: "🏃",
    targetPerWeek: 3,
    preferredSlot: "morning",
    createdAt: new Date(2026, 9, 1, 9).toISOString(), // long ago: 2026-10-01
    ...overrides,
  };
}

function mark(
  date: string,
  status: CheckinStatus = "done",
  slot: TimeSlot | null = "morning",
  habitId = "h1",
): Checkin {
  return {
    id: `${habitId}:${date}`,
    habitId,
    date,
    status,
    markedAt: parseDateKey(date).toISOString(),
    slot,
  };
}

/** Marks on `count` consecutive days starting `from` days from today. */
function series(
  from: number,
  count: number,
  status: CheckinStatus = "done",
  slot: TimeSlot | null = "morning",
): Checkin[] {
  return Array.from({ length: count }, (_, i) => mark(day(from + i), status, slot));
}

describe("getStreak", () => {
  it("counts consecutive done days ending today", () => {
    const checkins = [mark(day(-2)), mark(day(-1)), mark(day(0))];
    expect(getStreak("h1", checkins, TODAY)).toBe(3);
  });

  it("counts from yesterday when today is not done yet", () => {
    const checkins = [mark(day(-2)), mark(day(-1))];
    expect(getStreak("h1", checkins, TODAY)).toBe(2);
  });

  it("is broken by a skipped day", () => {
    const checkins = [mark(day(-3)), mark(day(-2), "skipped"), mark(day(-1)), mark(day(0))];
    expect(getStreak("h1", checkins, TODAY)).toBe(2);
  });

  it("is broken by a missing day", () => {
    const checkins = [mark(day(-3)), mark(day(-1)), mark(day(0))];
    expect(getStreak("h1", checkins, TODAY)).toBe(2);
  });

  it("is zero without marks and ignores other habits", () => {
    expect(getStreak("h1", [], TODAY)).toBe(0);
    expect(getStreak("h1", [mark(day(0), "done", "morning", "h2")], TODAY)).toBe(0);
  });

  it("still counts yesterday when today is skipped", () => {
    const checkins = [mark(day(-1)), mark(day(0), "skipped")];
    expect(getStreak("h1", checkins, TODAY)).toBe(1);
  });
});

describe("getCompletion", () => {
  it("uses a shorter window for a young habit", () => {
    // Created on Monday: the window is Mon..Thu, 4 days.
    const habit = makeHabit({ targetPerWeek: 7, createdAt: new Date(2026, 11, 7, 10).toISOString() });
    const checkins = [
      mark(day(-5)), // backdated before the habit existed: outside the window
      mark(day(-3)),
      mark(day(-2), "skipped"),
      mark(day(-1)),
      mark(day(0)),
    ];
    expect(getCompletion(habit, checkins, TODAY)).toEqual({
      done: 3,
      marks: 4,
      expected: 4,
      rate: 0.75,
      days: 4,
    });
  });

  it("uses one day for a habit created today", () => {
    const habit = makeHabit({ targetPerWeek: 7, createdAt: new Date(2026, 11, 10, 8).toISOString() });
    expect(getCompletion(habit, [], TODAY)).toEqual({
      done: 0,
      marks: 0,
      expected: 1,
      rate: 0,
      days: 1,
    });
  });

  it("uses the last 14 days for an old habit", () => {
    const habit = makeHabit({ targetPerWeek: 3 });
    const checkins = [
      mark(day(-14)), // 2026-11-26: outside
      mark(day(-13)), // 2026-11-27: first day of the window
      mark(day(-10)),
      mark(day(-7)),
      mark(day(-5), "skipped"),
      mark(day(0)),
    ];
    const completion = getCompletion(habit, checkins, TODAY);
    expect(completion).toMatchObject({ done: 4, marks: 5, expected: 6, days: 14 });
    expect(completion.rate).toBeCloseTo(4 / 6, 10);
  });

  it("caps the rate at 1", () => {
    const habit = makeHabit({ targetPerWeek: 1 });
    expect(getCompletion(habit, series(-4, 5), TODAY).rate).toBe(1);
  });
});

describe("getSlotStats and getBestSlot", () => {
  it("counts done and total per slot, ignoring null slots and other habits", () => {
    const checkins = [
      mark(day(-6), "done", "morning"),
      mark(day(-5), "done", "morning"),
      mark(day(-4), "skipped", "morning"),
      mark(day(-3), "done", "evening"),
      mark(day(-2), "done", null),
      mark(day(-1), "skipped", null),
      mark(day(0), "done", "day", "h2"),
    ];
    const stats = getSlotStats("h1", checkins);
    expect(stats.morning).toEqual({ done: 2, total: 3, rate: 2 / 3 });
    expect(stats.day).toEqual({ done: 0, total: 0, rate: 0 });
    expect(stats.evening).toEqual({ done: 1, total: 1, rate: 1 });
  });

  it("needs at least 5 marks in a slot", () => {
    expect(getBestSlot("h1", series(-3, 4, "done", "evening"))).toBeNull();
    expect(getBestSlot("h1", series(-4, 5, "done", "evening"))).toBe("evening");
  });

  it("picks the slot with the highest done rate", () => {
    const checkins = [
      ...series(-20, 4, "done", "evening"),
      mark(day(-16), "skipped", "evening"), // evening 4/5 = 80%
      ...series(-10, 3, "done", "morning"),
      ...series(-7, 3, "skipped", "morning"), // morning 3/6 = 50%
    ];
    expect(getBestSlot("h1", checkins)).toBe("evening");
  });

  it("ignores backdated marks without a slot", () => {
    expect(getBestSlot("h1", series(-9, 10, "done", null))).toBeNull();
  });

  it("keeps the earlier slot on a tie", () => {
    const checkins = [...series(-9, 5, "done", "evening"), ...series(-4, 5, "done", "morning")];
    expect(getBestSlot("h1", checkins)).toBe("morning");
  });
});

describe("isAtRisk", () => {
  it("is false when done today", () => {
    expect(isAtRisk(makeHabit(), [mark(day(-1)), mark(day(0))], TODAY)).toBe(false);
  });

  it("is false when today was skipped on purpose", () => {
    expect(isAtRisk(makeHabit(), [mark(day(-1)), mark(day(0), "skipped")], TODAY)).toBe(false);
  });

  it("is true when a streak would be lost", () => {
    expect(isAtRisk(makeHabit({ targetPerWeek: 1 }), [mark(day(-1))], TODAY)).toBe(true);
  });

  it("is true when the weekly goal needs every remaining day", () => {
    // Thursday: Thu, Fri, Sat, Sun left — 4 days for 4 times.
    expect(isAtRisk(makeHabit({ targetPerWeek: 4 }), [], TODAY)).toBe(true);
  });

  it("is false when there is still room in the week", () => {
    const habit = makeHabit({ targetPerWeek: 3 });
    expect(isAtRisk(habit, [mark("2026-12-07")], TODAY)).toBe(false);
    expect(isAtRisk(habit, [mark(day(-1), "skipped")], TODAY)).toBe(false);
  });

  it("counts done marks since Monday", () => {
    const sunday = "2026-12-13";
    const checkins = [mark("2026-12-07"), mark("2026-12-09")];
    expect(isAtRisk(makeHabit({ targetPerWeek: 3 }), checkins, sunday)).toBe(true);
    expect(isAtRisk(makeHabit({ targetPerWeek: 2 }), checkins, sunday)).toBe(false);
  });
});

describe("getHabitSuggestions", () => {
  const suggest = (habit: Habit, checkins: Checkin[], dismissed: Record<string, string> = {}) =>
    getHabitSuggestions(habit, checkins, TODAY, dismissed, NOW);

  it("suggests the better slot", () => {
    const checkins = [
      ...series(-16, 9, "done", "evening"),
      mark(day(-7), "skipped", "evening"), // evening 9/10
      ...series(-6, 2, "done", "morning"),
      ...series(-4, 5, "skipped", "morning"), // morning 2/7
    ];
    const slot = suggest(makeHabit(), checkins).find((s) => s.type === "slot");
    expect(slot).toEqual({
      key: "h1:slot:evening",
      habitId: "h1",
      type: "slot",
      current: "morning",
      proposed: "evening",
      text: "Чаще получается вечером — перенести?",
      reason: "вечером 9 из 10 (90%), утром 2 из 7 (29%)",
    });
  });

  it("mentions a preferred slot without marks", () => {
    const habit = makeHabit({ preferredSlot: "day", targetPerWeek: 2 });
    const slot = suggest(habit, series(-4, 5, "done", "evening")).find((s) => s.type === "slot");
    expect(slot?.reason).toBe("вечером 5 из 5 (100%), днём нет отметок");
  });

  it("does not suggest the slot that is already preferred", () => {
    const habit = makeHabit({ preferredSlot: "evening", targetPerWeek: 3 });
    expect(suggest(habit, series(-5, 6, "done", "evening"))).toEqual([]);
  });

  it("suggests a lower goal when completion is under 40%", () => {
    const habit = makeHabit({ targetPerWeek: 5 });
    const checkins = [mark(day(-3), "done", null), mark(day(-1), "done", null)];
    expect(suggest(habit, checkins)).toEqual([
      {
        key: "h1:goal-down:4",
        habitId: "h1",
        type: "goal-down",
        current: 5,
        proposed: 4,
        text: "Снизить цель до 4 раз в неделю?",
        reason: "за 14 дн выполнено 2 из 10 (20%) — меньше 40%",
      },
    ]);
  });

  it("uses the right word form for one time a week", () => {
    const habit = makeHabit({ targetPerWeek: 2 });
    const [down] = suggest(habit, [mark(day(-2), "done", null)]);
    expect(down.text).toBe("Снизить цель до 1 раза в неделю?");
    expect(down.reason).toBe("за 14 дн выполнено 1 из 4 (25%) — меньше 40%");
  });

  it("does not lower the goal of a young habit or below one", () => {
    const young = makeHabit({ targetPerWeek: 5, createdAt: new Date(2026, 11, 6, 9).toISOString() });
    expect(suggest(young, [])).toEqual([]);
    expect(suggest(makeHabit({ targetPerWeek: 1 }), [])).toEqual([]);
  });

  it("suggests a higher goal when completion is over 85% with 10+ marks", () => {
    const habit = makeHabit({ targetPerWeek: 3 });
    expect(suggest(habit, series(-11, 12))).toEqual([
      {
        key: "h1:goal-up:4",
        habitId: "h1",
        type: "goal-up",
        current: 3,
        proposed: 4,
        text: "Повысить цель до 4 раз в неделю?",
        reason: "за 14 дн выполнено 12 при цели 6 (100%) — больше 85%, 12 отметок",
      },
    ]);
  });

  it("counts skipped marks towards the 10 marks", () => {
    const habit = makeHabit({ targetPerWeek: 2 });
    const checkins = [...series(-9, 4), ...series(-5, 6, "skipped")];
    const [up] = suggest(habit, checkins);
    expect(up).toMatchObject({ type: "goal-up", proposed: 3 });
  });

  it("does not raise the goal with fewer than 10 marks or above 7", () => {
    expect(suggest(makeHabit({ targetPerWeek: 3 }), series(-8, 9))).toEqual([]);
    expect(suggest(makeHabit({ targetPerWeek: 7 }), series(-13, 14))).toEqual([]);
  });

  it("puts the slot suggestion before the goal one", () => {
    const habit = makeHabit({ targetPerWeek: 5 });
    const checkins = [...series(-4, 2, "done", "evening"), ...series(-2, 3, "skipped", "evening")];
    const suggestions = suggest(habit, checkins);
    expect(suggestions.map((s) => s.type)).toEqual(["slot", "goal-down"]);
    expect(suggestions[0].reason).toBe("вечером 2 из 5 (40%), утром нет отметок");
  });

  describe("muting after rejection", () => {
    const habit = makeHabit({ targetPerWeek: 5 });
    const checkins = [mark(day(-3), "done", null)];
    const rejectedAt = (date: Date) => ({ "h1:goal-down:4": date.toISOString() });

    it("hides a suggestion rejected 3 days ago", () => {
      expect(suggest(habit, checkins, rejectedAt(new Date(2026, 11, 7, 20)))).toEqual([]);
    });

    it("shows it again after 7 days", () => {
      expect(suggest(habit, checkins, rejectedAt(new Date(2026, 11, 3, 20)))).toHaveLength(1);
      expect(suggest(habit, checkins, rejectedAt(new Date(2026, 11, 2, 12)))).toHaveLength(1);
    });

    it("mutes only the exact key", () => {
      const dismissed = { "h1:goal-down:3": new Date(2026, 11, 9, 20).toISOString() };
      expect(suggest(habit, checkins, dismissed)).toHaveLength(1);
    });
  });
});

describe("sortHabitsForToday", () => {
  it("orders at risk, then not done, then done today, stable inside groups", () => {
    const habits = [
      makeHabit({ id: "done", targetPerWeek: 1 }),
      makeHabit({ id: "calm1", targetPerWeek: 1 }),
      makeHabit({ id: "streak", targetPerWeek: 1 }),
      makeHabit({ id: "calm2", targetPerWeek: 2 }),
      makeHabit({ id: "goal", targetPerWeek: 5 }),
    ];
    const checkins = [
      mark(day(0), "done", "morning", "done"),
      mark(day(-1), "done", "morning", "streak"),
    ];
    const original = [...habits];
    const sorted = sortHabitsForToday(habits, checkins, TODAY);
    expect(sorted.map((h) => h.id)).toEqual(["streak", "goal", "calm1", "calm2", "done"]);
    expect(habits).toEqual(original);
  });
});
