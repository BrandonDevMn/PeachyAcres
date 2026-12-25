import { describe, expect, it } from "vitest";
import { type Go, rollGo } from "../../src/game/gather";
import { findsAt } from "../../src/shared/chance";
import { stageAt } from "../../src/shared/stages";
import { bestTool } from "../../src/shared/tools";
import { TUNNELS } from "../../src/shared/tunnels";
import { WOODLANDS } from "../../src/shared/woodlands";

// Covers docs/design/gathering.md's dice (GATHER-5, GATHER-9 to GATHER-12). Dice are as a player would see
// them: the d100, then a d100 for each open find in order.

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
/** The user's list (2026-12-24): each find, the stage it opens at, and its chance on a hit. */
const MINE = [
  ["stone", 1, 100],
  ["coal", 5, 40],
  ["copper-ore", 11, 25],
  ["sand", 15, 20],
  ["iron-ore", 21, 22],
  ["gold-ore", 31, 20],
  ["uncut-diamond", 41, 18],
  ["darksteel-ore", 51, 16],
  ["mythreal-ore", 61, 14],
  ["adamantine-ore", 71, 12],
  ["necronium-ore", 81, 10],
] as const;
/** The lowest d100 that finds each, after Stone. */
const LOWEST = MINE.slice(1).map(([, , percent]) => 101 - percent);

describe("GATHER-5: a hit rolls for every open find", () => {
  it("a miss finds nothing and rolls only the d100", () => {
    const dice = rolls(35);
    expect(rollGo(dice, mine(81))).toEqual({ d100: 35, finds: [] });
    expect(dice.sides).toEqual([100]);
  });

  it("at 01 every hit finds Stone, and nothing else is rolled", () => {
    const dice = rolls(46);
    expect(rollGo(dice, mine(1))).toEqual({ d100: 46, finds: [{ itemId: "stone", quantity: 1 }] });
    expect(dice.sides).toEqual([100]);
  });

  it("each open find has a d100 of its own: high enough finds it, one lower doesn't", () => {
    expect(LOWEST).toEqual([61, 76, 81, 79, 81, 83, 85, 87, 89, 91]);
    const dice = rolls(100, ...LOWEST);
    expect(rollGo(dice, mine(81)).finds.map((f) => f.itemId)).toEqual(MINE.map(([id]) => id));
    expect(dice.sides).toEqual(Array(11).fill(100));
    expect(ids(mine(81), 100, ...LOWEST.map((n) => n - 1))).toEqual(["stone"]);
    expect(ids(mine(21), 100, 1, 76, 1, 79)).toEqual(["stone", "copper-ore", "iron-ore"]);
  });

  it("the mine's finds, stages and chances", () => {
    expect(findsAt("mining", stageAt(81)).map((d) => [d.itemId, d.from, d.percent])).toEqual(MINE);
  });

  it("foraging has Oak Wood, and Honey 35% from 11", () => {
    const wood = (stage: number): Go => ({ ...mine(stage), gather: "foraging" });
    expect(ids(wood(10), 100)).toEqual(["oak-wood"]);
    expect(ids(wood(11), 100, 66)).toEqual(["oak-wood", "honey"]);
    expect(ids(wood(11), 100, 65)).toEqual(["oak-wood"]);
  });
});

describe("GATHER-10: each find opens at its own stage", () => {
  it.each(MINE)("%s from %s, not before", (id, from) => {
    const open = (stage: number) => findsAt("mining", stageAt(stage)).filter((d) => d.open).map((d) => d.itemId);
    if (from > 1) expect(open(from - 1)).not.toContain(id);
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

describe("GATHER-9: one of everything, whatever the tool", () => {
  it("1 Stone with a Necronium Pickaxe, and 1 of everything else", () => {
    expect(rollGo(rolls(100, 61, 76), mine(11, "necronium-pickaxe")).finds).toEqual([
      { itemId: "stone", quantity: 1 },
      { itemId: "coal", quantity: 1 },
      { itemId: "copper-ore", quantity: 1 },
    ]);
  });
});

describe("GATHER-4, STAGE-6: the d100 has the stage's points taken off", () => {
  it("40 points off needs an 86 at level 1 with a Wooden tool", () => {
    const go = { ...mine(1), harder: 40 };
    expect(ids(go, 85)).toEqual([]);
    expect(ids(go, 86)).toEqual(["stone"]);
  });
});
