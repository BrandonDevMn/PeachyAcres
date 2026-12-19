import { describe, expect, it } from "vitest";
import { toStats } from "../../src/game/stats";
import { ENERGY_PER_LEVEL, HEALTH_PER_LEVEL, characterLevelOf, levelProgress, levelSum, xpForLevel } from "../../src/game/skills";

// Covers docs/specs/054-character-level.md, AC-1 and AC-3 (the pure rules).

describe("AC-1: the character level comes from the sum of skill levels", () => {
  it("a new character's sum is 6: level 1", () => {
    expect(levelSum({})).toBe(6);
    expect(characterLevelOf(6)).toBe(1);
    expect(levelProgress(6)).toEqual({ sum: 6, next: 10 });
  });

  it("every 10 of the sum is a level, with no top", () => {
    expect([9, 10, 19, 20, 30, 605].map(characterLevelOf)).toEqual([1, 2, 2, 3, 4, 61]);
    expect(levelProgress(13)).toEqual({ sum: 13, next: 20 });
  });

  it("Mining 3 and Fishing 3 with the rest at 1 add up to 10", () => {
    expect(levelSum({ mining: xpForLevel(3), fishing: xpForLevel(3) })).toBe(10);
  });

  it("each level adds 10 energy and 1 health", () => {
    expect([ENERGY_PER_LEVEL, HEALTH_PER_LEVEL]).toEqual([10, 1]);
  });
});

describe("AC-3: blessings add a tenth of the new maximum", () => {
  it("January at level 3: 132 energy; February: 13 health", () => {
    const level3 = { energy: 200, energyMax: 120, health: 50, healthMax: 12 };
    expect(toStats(level3, 1).energy.max).toBe(132);
    expect(toStats(level3, 2).health.max).toBe(13);
    expect(toStats(level3, 12)).toEqual({ energy: { current: 120, max: 120 }, health: { current: 12, max: 12 } });
  });
});
