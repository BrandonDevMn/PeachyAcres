import { describe, expect, it } from "vitest";
import { resolveTurn } from "../../src/game/battle";
import { findFrom } from "../../src/game/blessings";
import { rollCast } from "../../src/game/fishing";
import { rollGo } from "../../src/game/gather";
import { milkRoll } from "../../src/game/livestock";
import { bestTool } from "../../src/shared/tools";
import { BASE_CHANCE, SKILL_IDS, chanceOf, isSkillId, levelOf, skillGain, skillView, successFrom, xpForLevel } from "../../src/game/skills";

// Covers docs/design/skills.md (the pure rules).

/** Dice that answer these raw values in turn (a d100 of N is N - 1). */
const dice = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

describe("SKILL-1, SKILL-4: six skills, level 1, 0 XP, 40%", () => {
  it("lists them and starts them at level 1", () => {
    expect(SKILL_IDS).toEqual(["fishing", "mining", "foraging", "farming", "ranching", "combat"]);
    expect(skillView("mining", 0)).toEqual({ skill: "mining", level: 1, xp: 0, xpToNext: 100, chance: 40 });
    expect(BASE_CHANCE).toBe(39);
    expect(isSkillId("ranching")).toBe(true);
    expect(isSkillId("cooking")).toBe(false);
  });
});

describe("SKILL-3, SKILL-4: levels and chance", () => {
  it("level L to L + 1 takes L × 100 XP", () => {
    expect([1, 2, 3, 10].map(xpForLevel)).toEqual([0, 100, 300, 4500]);
    expect([0, 99, 100, 299, 300, 4499, 4500].map(levelOf)).toEqual([1, 1, 2, 2, 3, 9, 10]);
    expect(levelOf(-5)).toBe(1);
  });

  it("has no top level", () => {
    for (const level of [50, 51, 100, 500]) {
      expect(levelOf(xpForLevel(level))).toBe(level);
      expect(levelOf(xpForLevel(level) - 1)).toBe(level - 1);
    }
  });

  it("the chance is 39 + level, at most 100", () => {
    expect([1, 2, 10, 41, 80].map((l) => chanceOf(l))).toEqual([40, 41, 49, 80, 100]);
    expect([1, 2, 41].map((l) => successFrom(l))).toEqual([61, 60, 21]);
  });

  it("shows XP into the level, and says when an action levels up", () => {
    expect(skillView("fishing", 120)).toEqual({ skill: "fishing", level: 2, xp: 20, xpToNext: 200, chance: 41 });
    expect(skillGain("fishing", 90, 100)).toEqual({ skill: "fishing", level: 2, xp: 0, xpToNext: 200, chance: 41, leveledUp: true });
    expect(skillGain("fishing", 100, 110).leveledUp).toBe(false);
  });
});

describe("SKILL-4: the gathers, Ranching and Run use the skill", () => {
  it("SKILL-10: with a Wooden tool level 2 finds on a d100 of 60; level 1 doesn't", () => {
    const go = (gather: "fishing" | "mining" | "foraging", level: number) =>
      gather === "fishing" ? (rollCast(dice(59), { month: 12, season: "sprong", level, pole: bestTool("fishing-pole", ["fishing-pole"])! }).caught ? 1 : 0) : rollGo(dice(59), { gather, at: { world: 1, stage: 1 }, harder: 0, month: 12, level, tool: bestTool("axe", ["axe"])! }).finds.length;
    for (const gather of ["fishing", "mining", "foraging"] as const) expect([go(gather, 2), go(gather, 1)]).toEqual([1, 0]);
  });

  it("a fed animal at Ranching level 2 gives on 60; unfed never", () => {
    expect(milkRoll(dice(59), true, 2)).toEqual({ d100: 60, milk: true });
    expect(milkRoll(dice(59), true)).toEqual({ d100: 60, milk: false });
    expect(milkRoll(dice(99), false, 80).milk).toBe(false);
  });

  it("SKILL-15: Combat has no chance: Run rolls nothing", () => {
    expect(resolveTurn({ enemy: "sasquatch", enemyHp: 6, health: 5, level: 1 }, "run", dice(), { skill: 1, sword: null, armor: 0 }).status).toBe("fled");
  });
});

describe("SKILL-5: blessings add up", () => {
  it("March fishing at level 3 is 52% (from 49)", () => {
    expect(findFrom("fishing", 3, 3)).toBe(49);
    expect(findFrom("fishing", 4, 3)).toBe(59);
    expect(findFrom("mining", 5)).toBe(51);
    expect(findFrom("mining", 5, 60)).toBe(1); // never above 100%
  });
});
