import { describe, expect, it } from "vitest";
import { type Go, rollGo } from "../../src/game/gather";
import { findsAt, findsOf, oddsOf, ticketsAt } from "../../src/shared/chance";
import { bossAt } from "../../src/shared/bosses";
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
const share = (gather: "mining" | "foraging", stage: number) => Object.fromEntries(findsAt(gather, stageAt(stage)).filter((f) => f.open).map((f) => [f.itemId, f.percent]));
const tickets = (gather: "mining" | "foraging", stage: number) => findsAt(gather, stageAt(stage)).map((f) => f.tickets);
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

  it("one ticket is drawn from everyone's, in order", () => {
    // 11 Stone, 7 Coal, 1 Copper at 11.
    const dice = rolls(100, 19);
    expect(rollGo(dice, mine(11)).finds).toEqual([{ itemId: "copper-ore", quantity: 1 }]);
    expect(dice.sides).toEqual([100, 19]);
    expect([1, 11, 12, 18, 19].map((n) => ids(mine(11), 100, n))).toEqual([["stone"], ["stone"], ["coal"], ["coal"], ["copper-ore"]]);
  });

  it("1 as it opens, 1 more a stage for 15 stages, then 1 fewer a stage until it's gone", () => {
    expect([20, 21, 22, 35, 36, 37, 50, 51, 52, 200].map((n) => ticketsAt(n, 21, 31))).toEqual([0, 1, 2, 15, 16, 15, 2, 1, 0, 0]);
  });

  it("it never fades before the next one opens, and the last one never does", () => {
    expect([36, 60, 61, 75, 76].map((n) => ticketsAt(n, 21, 60))).toEqual([16, 16, 15, 1, 0]);
    expect([95, 96, 97, 5000].map((n) => ticketsAt(n, 81))).toEqual([15, 16, 16, 16]);
  });

  it("no find is special: every one but the last has the same tickets at the same age, and lasts 31 stages", () => {
    for (const gather of ["mining", "foraging"] as const) {
      const finds = findsOf(gather);
      const life = (i: number) => Array.from({ length: 40 }, (_, age) => tickets(gather, finds[i]!.from + age)[i]!);
      for (let i = 0; i < finds.length - 1; i++) {
        expect(life(i), finds[i]!.itemId).toEqual(life(0));
        expect(life(i).filter((t) => t > 0)).toHaveLength(31);
      }
    }
  });

  it("both start with only the first find and end with only the last", () => {
    for (const [gather, first, last, from] of [["mining", "stone", "necronium-ore", 102], ["foraging", "oak-wood", "cherry-wood", 92]] as const) {
      expect(share(gather, 1)).toEqual({ [first]: 100 });
      expect(Object.keys(share(gather, from - 1))).toHaveLength(2);
      for (const n of [from, from + 1, 500]) expect(share(gather, n)).toEqual({ [last]: 100 });
    }
  });

  it("there's always something to find, and the shares come to about 100", () => {
    for (const gather of ["mining", "foraging"] as const)
      for (const n of STAGES) {
        const open = Object.values(share(gather, n));
        expect(open.every((p) => p > 0), `${gather} ${n}`).toBe(true);
        expect(Math.abs(open.reduce((a, b) => a + b, 0) - 100)).toBeLessThanOrEqual(2); // each to the nearest percent
      }
  });

  it("some stages, as the user approved them", () => {
    expect(share("mining", 5)).toEqual({ stone: 83, coal: 17 });
    expect(share("mining", 36)).toEqual({ "copper-ore": 16, sand: 26, "iron-ore": 42, "gold-ore": 16 });
    expect([46, 56, 66, 76, 86].map((n) => Math.max(...Object.values(share("mining", n))))).toEqual([57, 57, 57, 57, 57]);
    expect(share("foraging", 21)).toEqual({ "oak-wood": 48, honey: 48, "maple-wood": 4 });
    expect(share("foraging", 81)).toEqual({ walnut: 4, "owl-feather": 48, "cherry-wood": 48 });
  });
});

describe("GATHER-10: each find opens at its own stage", () => {
  it("the mine's and the woods', in order", () => {
    expect(findsOf("mining").map((f) => [f.itemId, f.from])).toEqual(MINE);
    expect(findsOf("foraging").map((f) => [f.itemId, f.from])).toEqual([["oak-wood", 1], ["honey", 11], ["maple-wood", 21], ["four-leaf-clover", 31], ["willow-wood", 41], ["walnut", 51], ["owl-feather", 61], ["cherry-wood", 71]]);
  });
  it.each(MINE)("%s from %s, not before, and never on a boss's stage", (id, from) => {
    const open = (stage: number) => findsAt("mining", stageAt(stage)).filter((d) => d.open).map((d) => d.itemId);
    if (from > 1) expect(open(from - 1)).not.toContain(id);
    expect(open(from).at(-1)).toBe(id);
    expect(bossAt(from)).toBeNull();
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
    expect(rollGo(rolls(100, 15), mine(11, "necronium-pickaxe")).finds).toEqual([{ itemId: "coal", quantity: 1 }]);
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
