import { describe, expect, it } from "vitest";
import { SCHEMA_VERSION, createEmptyState, migrate, parseImport, serializeState } from "./storage";

describe("migrate", () => {
  it("keeps a current-version state", () => {
    const state = createEmptyState();
    state.habits.push({
      id: "h1",
      name: "Бег",
      icon: "🏃",
      targetPerWeek: 3,
      preferredSlot: "morning",
      createdAt: "2026-12-01T05:00:00.000Z",
    });
    expect(migrate(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it("migrates version 0 (no version field, no slot)", () => {
    const v0 = {
      habits: [],
      checkins: [{ id: "c1", habitId: "h1", date: "2026-12-01", status: "done", markedAt: "x" }],
      events: [],
      saved: [],
      hidden: ["n1"],
    };
    const state = migrate(v0);
    expect(state?.version).toBe(SCHEMA_VERSION);
    expect(state?.checkins[0].slot).toBeNull();
    expect(state?.news.hidden).toEqual(["n1"]);
    expect(state?.adaptation.log).toEqual([]);
  });

  it("rejects foreign data and newer versions", () => {
    expect(migrate("text")).toBeNull();
    expect(migrate({ foo: 1 })).toBeNull();
    expect(migrate({ version: SCHEMA_VERSION + 1 })).toBeNull();
  });

  it("fills missing parts with defaults", () => {
    const state = migrate({ version: 1, habits: [] });
    expect(state).toEqual(createEmptyState());
  });
});

describe("parseImport", () => {
  it("round-trips an export", () => {
    const state = createEmptyState();
    const result = parseImport(serializeState(state));
    expect(result).toEqual({ ok: true, state });
  });

  it("explains a broken file", () => {
    expect(parseImport("{oops").ok).toBe(false);
    expect(parseImport("[1,2]").ok).toBe(false);
  });
});
