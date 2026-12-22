import { describe, expect, it } from "vitest";
import { resolveTurn } from "../../src/game/battle";
import { findFrom } from "../../src/game/blessings";
import { harvestRoll } from "../../src/game/farming";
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

describe("SKILL-1, SKILL-4: six skills, level 1, 0 XP, 60%", () => {
  it("lists them and starts them at level 1", () => {
    expect(SKILL_IDS).toEqual(["fishing", "mining", "foraging", "farming", "ranching", "combat"]);
    expect(skillView("mining", 0)).toEqual({ skill: "mining", level: 1, xp: 0, xpToNext: 10, chance: 60 });
    expect(BASE_CHANCE).toBe(59);
    expect(isSkillId("ranching")).toBe(true);
    expect(isSkillId("cooking")).toBe(false);
  });
});

describe("SKILL-3, SKILL-4: levels and chance", () => {
  it("level L to L + 1 takes L × 10 XP", () => {
    expect([1, 2, 3, 10].map(xpForLevel)).toEqual([0, 10, 30, 450]);
    expect([0, 9, 10, 29, 30, 449, 450].map(levelOf)).toEqual([1, 1, 2, 2, 3, 9, 10]);
    expect(levelOf(-5)).toBe(1);
  });

  it("has no top level", () => {
    for (const level of [50, 51, 100, 500]) {
      expect(levelOf(xpForLevel(level))).toBe(level);
      expect(levelOf(xpForLevel(level) - 1)).toBe(level - 1);
    }
  });

  it("the chance is 59 + level, at most 100", () => {
    expect([1, 2, 10, 41, 80].map((l) => chanceOf(l))).toEqual([60, 61, 69, 100, 100]);
    expect([1, 2, 41].map((l) => successFrom(l))).toEqual([41, 40, 1]);
  });

  it("shows XP into the level, and says when an action levels up", () => {
    expect(skillView("fishing", 12)).toEqual({ skill: "fishing", level: 2, xp: 2, xpToNext: 20, chance: 61 });
    expect(skillGain("fishing", 9, 10)).toEqual({ skill: "fishing", level: 2, xp: 0, xpToNext: 20, chance: 61, leveledUp: true });
    expect(skillGain("fishing", 10, 11).leveledUp).toBe(false);
  });
});

describe("SKILL-4: the gathers, Ranching and Run use the skill", () => {
  it("level 2 finds on a d100 of 40; level 1 doesn't", () => {
    const go = (gather: "fishing" | "mining" | "foraging", level: number) =>
      rollGo(dice(39), { gather, seasonal: "bloom-bass", at: { world: 1, stage: 1 }, harder: 0, month: 12, level, tool: bestTool("axe", ["axe"])! }).finds.length;
    for (const gather of ["fishing", "mining", "foraging"] as const) expect([go(gather, 2), go(gather, 1)]).toEqual([1, 0]);
  });

  it("a fed animal at Ranching level 2 gives on 40; unfed never", () => {
    expect(milkRoll(dice(39), true, 2)).toEqual({ d100: 40, milk: true });
    expect(milkRoll(dice(39), true)).toEqual({ d100: 40, milk: false });
    expect(milkRoll(dice(99), false, 80).milk).toBe(false);
  });

  it("Run is a d100: 41 escapes at level 1, 31 at level 11", () => {
    const run = (raw: number, level?: number) => resolveTurn({ enemy: "sasquatch", enemyHp: 6, health: 5 }, "run", dice(raw, 0), level).status;
    expect(run(40)).toBe("fled");
    expect(run(39)).toBe("active");
    expect(run(30, 11)).toBe("fled");
  });
});

describe("SKILL-4: the abundant harvest", () => {
  it("a miss gives 1 crop; a success rolls a d3: 1 or 2 gives 1, 3 gives 2", () => {
    expect(harvestRoll(dice(39))).toEqual({ d100: 40, d3: null, crops: 1 });
    expect(harvestRoll(dice(40, 0))).toEqual({ d100: 41, d3: 1, crops: 1 });
    expect(harvestRoll(dice(40, 1))).toEqual({ d100: 41, d3: 2, crops: 1 });
    expect(harvestRoll(dice(40, 2))).toEqual({ d100: 41, d3: 3, crops: 2 });
    expect(harvestRoll(dice(39, 2), 2)).toEqual({ d100: 40, d3: 3, crops: 2 });
  });
});

describe("SKILL-5: blessings add up", () => {
  it("March fishing at level 3 is 72% (from 29)", () => {
    expect(findFrom("fishing", 3, 3)).toBe(29);
    expect(findFrom("fishing", 4, 3)).toBe(39);
    expect(findFrom("mining", 5)).toBe(31);
    expect(findFrom("mining", 5, 60)).toBe(1); // never above 100%
  });
});
