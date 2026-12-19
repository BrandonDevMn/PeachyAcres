import { describe, expect, it } from "vitest";
import { STARTING_STATS, clampStat, toStats } from "../../src/game/stats";

// Covers docs/specs/018-energy-health.md rule 1 (pure logic).

describe("Rule 1: starting values", () => {
  it("new characters start at energy 100 of 100, health 10 of 10", () => {
    expect(toStats(STARTING_STATS, 12)).toEqual({ energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } });
  });
});

describe("Rule 1: whole numbers from 0 to the maximum", () => {
  it.each([
    [7, 10, { current: 7, max: 10 }],
    [12, 10, { current: 10, max: 10 }],
    [-3, 10, { current: 0, max: 10 }],
    [4.8, 25.9, { current: 4, max: 25 }],
    [3, -1, { current: 0, max: 0 }],
  ])("%s of %s", (current, max, expected) => {
    expect(clampStat(current, max)).toEqual(expected);
  });

  it("applies to both stats", () => {
    expect(toStats({ energy: 3, energyMax: 12, health: 15, healthMax: 10 }, 12)).toEqual({
      energy: { current: 3, max: 12 },
      health: { current: 10, max: 10 },
    });
  });
});
