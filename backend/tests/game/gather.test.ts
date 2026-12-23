import { describe, expect, it } from "vitest";
import { type Go, rollGo } from "../../src/game/gather";
import { findDice } from "../../src/shared/chance";
import { pondFor } from "../../src/shared/ponds";
import { bestTool } from "../../src/shared/tools";
import { tunnelFor } from "../../src/shared/tunnels";
import type { StageAt } from "../../src/shared/types";
import { woodlandFor } from "../../src/shared/woodlands";

// Covers docs/design/gathering.md's dice (GATHER-5, GATHER-9 to GATHER-11). Dice are as a player would see
// them: the d100, then each open die in order, then how many of the main item.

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
const at = (name: string): StageAt => {
  const [world, stage] = name.split("-").map(Number);
  return { world: world!, stage: stage! };
};
const mine = (stage: string, tool = "pickaxe"): Go => ({
  gather: "mining",
  seasonal: tunnelFor("fumble").uncut,
  at: at(stage),
  harder: 0,
  month: 12,
  level: 1,
  tool: bestTool("pickaxe", [tool])!,
});
const ids = (go: Go, ...dice: number[]) => rollGo(rolls(...dice), go).finds.map((f) => f.itemId);

describe("GATHER-5: a hit rolls every open die", () => {
  it("a miss finds nothing and rolls only the d100", () => {
    const dice = rolls(40);
    expect(rollGo(dice, mine("3-5"))).toEqual({ d100: 40, finds: [] });
    expect(dice.sides).toEqual([100]);
  });

  it("at 1-1 every hit finds Stone, and nothing else is rolled", () => {
    const dice = rolls(41);
    expect(rollGo(dice, mine("1-1"))).toEqual({ d100: 41, finds: [{ itemId: "stone", quantity: 1 }] });
    expect(dice.sides).toEqual([100]);
  });

  it("the highest number on a die finds its item, anything lower doesn't", () => {
    expect(ids(mine("3-5"), 100, 2, 3, 6, 10, 20)).toEqual(["stone", "coal", "iron-ore", "gold-ore", "uncut-amberleaf", "uncut-diamond"]);
    expect(ids(mine("3-5"), 100, 1, 2, 5, 9, 19)).toEqual(["stone"]);
    expect(ids(mine("3-5"), 100, 1, 3, 1, 1, 20)).toEqual(["stone", "iron-ore", "uncut-diamond"]);
  });

  it("the dice of the mine: d1, d2, d3, d6, d10, d20", () => {
    const dice = rolls(100, 1, 1, 1, 1, 1);
    rollGo(dice, mine("9-9"));
    expect(dice.sides).toEqual([100, 2, 3, 6, 10, 20]); // the d1 always hits, so it isn't rolled
    expect(findDice("mining", "uncut-amberleaf", at("9-9")).map((d) => [d.sides, d.percent])).toEqual([[1, 100], [2, 50], [3, 33], [6, 17], [10, 10], [20, 5]]);
  });

  it("fishing has two, the main item and the pond's own, a d10; foraging has Honey between them, a d3", () => {
    const fish: Go = { ...mine("3-1"), gather: "fishing", seasonal: pondFor("winturr").fish };
    const wood: Go = { ...mine("3-1"), gather: "foraging", seasonal: woodlandFor("winturr").discovery };
    expect(ids(fish, 100, 10)).toEqual(["trout", "frostbite-flounder"]);
    expect(ids(fish, 100, 9)).toEqual(["trout"]);
    expect(ids(wood, 100, 3, 10)).toEqual(["oak-wood", "honey", "frostcap-mushroom"]);
    expect(ids(wood, 100, 2, 9)).toEqual(["oak-wood"]);
  });
});

describe("GATHER-10: each die opens at its own stage", () => {
  it.each([
    ["1-1", ["stone"]],
    ["1-4", ["stone"]],
    ["1-5", ["stone", "coal"]],
    ["1-10", ["stone", "coal"]],
    ["2-1", ["stone", "coal", "iron-ore"]],
    ["2-4", ["stone", "coal", "iron-ore"]],
    ["2-5", ["stone", "coal", "iron-ore", "gold-ore"]],
    ["2-10", ["stone", "coal", "iron-ore", "gold-ore"]],
    ["3-1", ["stone", "coal", "iron-ore", "gold-ore", "uncut-amberleaf"]],
    ["3-4", ["stone", "coal", "iron-ore", "gold-ore", "uncut-amberleaf"]],
    ["3-5", ["stone", "coal", "iron-ore", "gold-ore", "uncut-amberleaf", "uncut-diamond"]],
    ["4-1", ["stone", "coal", "iron-ore", "gold-ore", "uncut-amberleaf", "uncut-diamond"]],
  ])("mining at %s: %j", (stage, open) => {
    expect(findDice("mining", "uncut-amberleaf", at(stage)).filter((d) => d.open).map((d) => d.itemId)).toEqual(open);
  });

  it.each([["fishing", [1, 1, 1, 2, 2]], ["foraging", [1, 1, 2, 3, 3]]] as const)("%s: Honey from 2-1 in the woods, and the season's own from 3-1", (gather, counts) => {
    const open = (stage: string) => findDice(gather, "bloom-bass", at(stage)).filter((d) => d.open).length;
    expect(["1-1", "1-10", "2-1", "3-1", "4-1"].map(open)).toEqual(counts);
  });
});

describe("GATHER-9: a better tool brings more of the main item only", () => {
  it("up to 5 Stone with a Diamond Pickaxe, and 1 of everything else", () => {
    expect(rollGo(rolls(100, 2, 3, 1, 10, 1, 5), mine("3-5", "diamond-pickaxe")).finds).toEqual([
      { itemId: "stone", quantity: 5 },
      { itemId: "coal", quantity: 1 },
      { itemId: "iron-ore", quantity: 1 },
      { itemId: "uncut-amberleaf", quantity: 1 },
    ]);
  });
});

describe("GATHER-4, STAGE-6: the d100 has the stage's points taken off", () => {
  it("40 points off needs an 81 at level 1", () => {
    const go = { ...mine("3-1"), harder: 40 };
    expect(ids(go, 80)).toEqual([]);
    expect(ids(go, 81, 1, 1, 1, 1)).toEqual(["stone"]);
  });
});
