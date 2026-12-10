import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  formatAge,
  greeting,
  monthMatrix,
  slotOfHour,
  startOfWeek,
  toDateKey,
} from "./date";

describe("date helpers", () => {
  it("formats local day keys", () => {
    expect(toDateKey(new Date(2026, 11, 1, 23, 30))).toBe("2026-12-01");
  });

  it("adds days across months", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
    expect(daysBetween("2026-11-26", "2026-12-10")).toBe(14);
  });

  it("starts weeks on Monday", () => {
    expect(startOfWeek("2026-12-10")).toBe("2026-12-07"); // Thursday → Monday
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07"); // Sunday → Monday
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07");
  });

  it("builds a full month grid", () => {
    const weeks = monthMatrix(2026, 11); // December 2026
    expect(weeks[0][0]).toBe("2026-11-30");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat()).toContain("2026-12-31");
  });

  it("maps hours to slots and greetings", () => {
    expect(slotOfHour(7)).toBe("morning");
    expect(slotOfHour(13)).toBe("day");
    expect(slotOfHour(21)).toBe("evening");
    expect(slotOfHour(2)).toBe("evening");
    expect(greeting(8)).toBe("Доброе утро");
    expect(greeting(23)).toBe("Доброй ночи");
  });

  it("formats age", () => {
    expect(formatAge(0.01)).toBe("только что");
    expect(formatAge(0.5)).toBe("30 мин назад");
    expect(formatAge(2)).toBe("2 ч назад");
    expect(formatAge(72)).toBe("3 дн назад");
  });
});
