import { describe, expect, it } from "vitest";
import { type Go, rollGo } from "../../src/game/gather";
import { findsAt, oddsOf } from "../../src/shared/chance";
import { stageAt } from "../../src/shared/stages";
import { bestTool } from "../../src/shared/tools";
import { TUNNELS } from "../../src/shared/tunnels";
import { WOODLANDS } from "../../src/shared/woodlands";

// Covers docs/design/gathering.md's dice (GATHER-5, GATHER-9 to GATHER-12). Dice are as a player would see
// them: the d100, then on a hit the d100 that picks the find.

const rolls = (...dice: number[]) => {
  const sides: number[] = [];
  const roll = (n: number) => {
    sides.push(n);
    const die = dice.shift()!;
    expect(die).toBeLessThanOrEqual(n);
    return die - 1;
  };
  return Object.assign(roll, { sides });
};
const mine = (stage: number, tool = "pickaxe"): Go => ({ gather: "mining", at: stageAt(stage), harder: 0, month: 12, level: 1, tool: bestTool("pickaxe", [tool])! });
const ids = (go: Go, ...dice: number[]) => rollGo(rolls(...dice), go).finds.map((f) => f.itemId);
const share = (gather: "mining" | "foraging", stage: number, fortune = 0) => Object.fromEntries(findsAt(gather, stageAt(stage), fortune).filter((f) => f.percent).map((f) => [f.itemId, f.percent]));
const STAGES = Array.from({ length: 130 }, (_, i) => i + 1);
/** Where each opens. The user's (2026-12-24). */
const MINE = [["stone", 1], ["coal", 5], ["copper-ore", 11], ["sand", 15], ["iron-ore", 21], ["gold-ore", 31], ["uncut-diamond", 41], ["darksteel-ore", 51], ["mythreal-ore", 61], ["adamantine-ore", 71], ["necronium-ore", 81]] as const;

describe("GATHER-5: a hit picks one find from the stage's pool", () => {
  it("a miss finds nothing and rolls only the d100", () => {
    const dice = rolls(35);
    expect(rollGo(dice, mine(81))).toEqual({ d100: 35, finds: [] });
    expect(dice.sides).toEqual([100]);
  });

  it("at 01 every hit is Stone, with nothing else to roll for", () => {
    const dice = rolls(61);
    expect(rollGo(dice, mine(1))).toEqual({ d100: 61, finds: [{ itemId: "stone", quantity: 1 }] });
    expect(dice.sides).toEqual([100]);
  });

  it("one d100 goes through the shares in order", () => {
    // 68 Stone, 22 Coal, 10 Copper at 11.
    expect([1, 68, 69, 90, 91, 100].map((n) => ids(mine(11), 100, n))).toEqual([["stone"], ["stone"], ["coal"], ["coal"], ["copper-ore"], ["copper-ore"]]);
  });

  it("the shares are whole, never below 0, and always 100 in all, with a rune or not", () => {
    for (const gather of ["mining", "foraging"] as const)
      for (const n of STAGES)
        for (const fortune of [0, 5, 10, 15]) {
          const shares = findsAt(gather, stageAt(n), fortune).map((f) => f.percent);
          expect(shares.reduce((a, b) => a + b, 0), `${gather} ${n}`).toBe(100);
          expect(shares.every((s) => Number.isInteger(s) && s >= 0)).toBe(true);
        }
  });

  it("the main find never grows from one stage to the next", () => {
    for (const [gather, main] of [["mining", "stone"], ["foraging", "oak-wood"]] as const) {
      const shares = STAGES.map((n) => share(gather, n)[main]!);
      for (let i = 1; i < shares.length; i++) expect(shares[i]!, `stage ${i + 1}`).toBeLessThanOrEqual(shares[i - 1]!);
    }
  });

  it("some stages, and the ones between them", () => {
    expect(share("mining", 4)).toEqual({ stone: 100 });
    expect(share("mining", 40)).toEqual({ stone: 20, coal: 22, sand: 6, "copper-ore": 6, "iron-ore": 14, "gold-ore": 32 });
    expect(share("mining", 81)).toEqual({ stone: 8, coal: 22, sand: 4, "copper-ore": 3, "iron-ore": 3, "gold-ore": 3, "uncut-diamond": 3, "darksteel-ore": 5, "mythreal-ore": 11, "adamantine-ore": 28, "necronium-ore": 10 });
    expect(share("mining", 7)).toEqual({ stone: 85, coal: 15 });
    expect(share("mining", 130)).toEqual(share("mining", 100));
    expect([10, 11, 16, 21, 90].map((n) => share("foraging", n).honey ?? 0)).toEqual([0, 10, 23, 35, 35]);
  });

  it("MAGIC-4: Fortune takes from the main find, as much as it has, and nothing with only one to find", () => {
    expect(share("mining", 1, 15)).toEqual({ stone: 100 });
    expect(share("mining", 11, 10)).toEqual({ stone: 58, coal: 29, "copper-ore": 13 });
    expect(share("foraging", 21, 15)).toEqual({ "oak-wood": 50, honey: 50 });
    expect(share("mining", 81, 15).stone).toBeUndefined();
  });
});

describe("GATHER-10: each find opens at its own stage, at 10%", () => {
  it.each(MINE)("%s from %s, not before", (id, from) => {
    const open = (stage: number) => findsAt("mining", stageAt(stage)).filter((d) => d.open).map((d) => d.itemId);
    if (from > 1) {
      expect(open(from - 1)).not.toContain(id);
      expect(share("mining", from)[id]).toBe(10);
    }
    expect(open(from).at(-1)).toBe(id);
    expect(open(200)).toContain(id);
  });
});

describe("GATHER-12: the seasonal finds can't be found", () => {
  it("no activity has one", () => {
    const found = [...(["mining", "foraging"] as const).flatMap((g) => findsAt(g, stageAt(500)).map((d) => d.itemId as string))];
    for (const id of [...TUNNELS.flatMap((t) => [t.uncut, t.jewel]), ...WOODLANDS.map((w) => w.discovery)]) expect(found).not.toContain(id);
  });
});

describe("GATHER-9: 1 of one thing, whatever the tool", () => {
  it("1 Coal with a Necronium Pickaxe", () => {
    expect(rollGo(rolls(100, 80), mine(11, "necronium-pickaxe")).finds).toEqual([{ itemId: "coal", quantity: 1 }]);
  });
});

describe("GATHER-4, STAGE-6: the d100 has the stage's points taken off", () => {
  it("30 points off needs a 91 at level 1 with a Trusty tool", () => {
    const go = { ...mine(1), harder: 30 };
    expect(ids(go, 90)).toEqual([]);
    expect(ids(go, 91)).toEqual(["stone"]);
  });
});

describe("ACT-17: a chance in words", () => {
  it.each([[100, "Very favorable", "green"], [80, "Very favorable", "green"], [79, "Favorable", "green"], [60, "Favorable", "green"], [59, "Neutral", "yellow"], [40, "Neutral", "yellow"], [39, "Unfavorable", "red"], [20, "Unfavorable", "red"], [19, "Very unfavorable", "red"], [1, "Very unfavorable", "red"]] as const)("%i% is %s", (chance, words, light) => {
    expect(oddsOf(chance)).toMatchObject({ words, light });
  });
});
