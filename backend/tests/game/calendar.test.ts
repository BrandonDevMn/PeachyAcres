import { describe, expect, it } from "vitest";
import { DAYS_PER_YEAR, MONTHS, dateOf } from "../../src/game/calendar";

// Covers docs/specs/019-calendar.md, AC-2 (pure logic).

describe("AC-2: day counts map to dates", () => {
  it("has four 30-day months, 120 days a year", () => {
    expect(MONTHS).toEqual(["sprong", "soomer", "fumble", "winturr"]);
    expect(DAYS_PER_YEAR).toBe(120);
  });

  it.each([
    [0, 1, "sprong", 1],
    [29, 1, "sprong", 30],
    [30, 1, "soomer", 1],
    [59, 1, "soomer", 30],
    [60, 1, "fumble", 1],
    [90, 1, "winturr", 1],
    [119, 1, "winturr", 30],
    [120, 2, "sprong", 1],
    [479, 4, "winturr", 30],
    [11_880, 100, "sprong", 1],
  ])("day %s is %s %s %s", (dayCount, year, month, day) => {
    expect(dateOf(dayCount)).toEqual({ dayCount, year, month, day });
  });

  it("never goes below day 0, and uses whole days", () => {
    expect(dateOf(-5)).toEqual({ dayCount: 0, year: 1, month: "sprong", day: 1 });
    expect(dateOf(30.9)).toEqual({ dayCount: 30, year: 1, month: "soomer", day: 1 });
  });
});
