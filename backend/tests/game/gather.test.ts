import { describe, expect, it } from "vitest";
import { type Go, rollGo } from "../../src/game/gather";
import { findDice } from "../../src/shared/chance";
import { PONDS } from "../../src/shared/ponds";
import { stageAt } from "../../src/shared/stages";
import { bestTool } from "../../src/shared/tools";
import { TUNNELS } from "../../src/shared/tunnels";
import { WOODLANDS } from "../../src/shared/woodlands";

// Covers docs/design/gathering.md's dice (GATHER-5, GATHER-9 to GATHER-12). Dice are as a player would see
// them: the d100, then each open die in order.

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
/** The user's list (2026-12-23): each find, the stage it opens at, and its die. */
const MINE = [
  ["stone", 1, 1],
  ["coal", 5, 2],
  ["copper-ore", 11, 3],
  ["sand", 15, 4],
  ["iron-ore", 21, 5],
  ["gold-ore", 31, 6],
  ["uncut-diamond", 41, 7],
  ["darksteel-ore", 51, 8],
  ["mythreal-ore", 61, 9],
  ["adamantine-ore", 71, 10],
  ["necronium-ore", 81, 11],
] as const;

describe("GATHER-5: a hit rolls every open die", () => {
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

  it("the highest number on a die finds its item, anything lower doesn't", () => {
    expect(ids(mine(81), 100, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11)).toEqual(MINE.map(([id]) => id));
    expect(ids(mine(81), 100, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10)).toEqual(["stone"]);
    expect(ids(mine(21), 100, 1, 3, 1, 5)).toEqual(["stone", "copper-ore", "iron-ore"]);
  });

  it("the nth find in the mine is 1 in n", () => {
    expect(findDice("mining", stageAt(81)).map((d) => [d.itemId, d.from, d.sides])).toEqual(MINE);
    expect(findDice("mining", stageAt(81)).map((d) => d.percent)).toEqual([100, 50, 33, 25, 20, 17, 14, 13, 11, 10, 9]);
  });

  it("fishing has only Trout; foraging has Oak Wood, and Honey 1 in 2 from 11", () => {
    expect(ids({ ...mine(99), gather: "fishing" }, 100)).toEqual(["trout"]);
    const wood = (stage: number): Go => ({ ...mine(stage), gather: "foraging" });
    expect(ids(wood(10), 100)).toEqual(["oak-wood"]);
    expect(ids(wood(11), 100, 2)).toEqual(["oak-wood", "honey"]);
    expect(ids(wood(11), 100, 1)).toEqual(["oak-wood"]);
  });
});

describe("GATHER-10: each die opens at its own stage", () => {
  it.each(MINE)("%s from %s, not before", (id, from) => {
    const open = (stage: number) => findDice("mining", stageAt(stage)).filter((d) => d.open).map((d) => d.itemId);
    if (from > 1) expect(open(from - 1)).not.toContain(id);
    expect(open(from).at(-1)).toBe(id);
    expect(open(200)).toContain(id);
  });
});

describe("GATHER-12: the seasonal finds can't be found", () => {
  it("no die of any activity has one", () => {
    const found = (["fishing", "mining", "foraging"] as const).flatMap((g) => findDice(g, stageAt(500)).map((d) => d.itemId as string));
    for (const id of [...PONDS.map((p) => p.fish), ...TUNNELS.flatMap((t) => [t.uncut, t.jewel]), ...WOODLANDS.map((w) => w.discovery)]) expect(found).not.toContain(id);
  });
});

describe("GATHER-9: one of everything, whatever the tool", () => {
  it("1 Stone with a Necronium Pickaxe, and 1 of everything else", () => {
    expect(rollGo(rolls(100, 2, 3), mine(11, "necronium-pickaxe")).finds).toEqual([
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
