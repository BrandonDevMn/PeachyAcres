import { describe, expect, it } from "vitest";
import {
  LEGACY_SPOT,
  RARITY_SIDES,
  castRefusal,
  isPondId,
  pondOf,
  rarityAt,
  rollCast,
} from "../../src/game/fishing";
import { balance } from "../../src/shared/balance";
import { FISH, FISH_BY_RARITY, RARITIES, rarityOf } from "../../src/shared/fish";
import { POND, PONDS } from "../../src/shared/ponds";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/fishing.md and gathering.md (pure logic).

const WOODEN = bestTool("fishing-pole", ["fishing-pole"])!;

describe("GATHER-1, GATHER-7: one pond, all year", () => {
  it("Lazy Lure Pond; any pond an old page names means it", () => {
    expect(POND).toMatchObject({ id: "lazy-lure-pond", name: "Lazy Lure Pond" });
    expect(PONDS).toHaveLength(4);
    expect(isPondId("puddlewick-pond")).toBe(true);
    expect(isPondId("trout-pond")).toBe(false);
    for (const id of [POND.id, LEGACY_SPOT, ...PONDS.map((p) => p.id)]) expect(pondOf(id)).toBe(POND);
    expect([pondOf("ocean"), pondOf(7)]).toEqual([null, null]);
  });
});

describe("GATHER-2: what stops a cast, in order", () => {
  it.each([
    [{ pole: null, energy: 0 }, "no_fishing_pole"],
    [{ pole: WOODEN, energy: 9 }, "too_tired"],
    [{ pole: WOODEN, energy: 10 }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(castRefusal(state)).toBe(refusal);
  });
});

describe("FISH-3: the rarities and their odds", () => {
  it("are the user's, and come to exactly 100", () => {
    const odds = balance.fishing.rarityOdds;
    expect(odds).toEqual({ common: 50.26, uncommon: 35, rare: 13, epic: 1.5, legendary: 0.2, mythic: 0.04 });
    expect(RARITIES.reduce((n, r) => n + Math.round(odds[r] * 100), 0)).toBe(RARITY_SIDES);
  });

  it("every roll counted: each rarity gets exactly its share", () => {
    const seen = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<string, number>;
    for (let roll = 1; roll <= RARITY_SIDES; roll++) seen[rarityAt(roll)]!++;
    expect(seen).toEqual({ common: 5026, uncommon: 3500, rare: 1300, epic: 150, legendary: 20, mythic: 4 });
    expect([rarityAt(5026), rarityAt(5027), rarityAt(9996), rarityAt(9997)]).toEqual(["common", "uncommon", "legendary", "mythic"]);
  });
});

describe("FISH-2, FISH-4: a cast's rolls", () => {
  const rolls = (...dice: number[]) => {
    const sides: number[] = [];
    return Object.assign((n: number) => (sides.push(n), dice.shift()! - 1), { sides });
  };

  it("bites or not, then the rarity, then the fish; a miss rolls only once", () => {
    const hit = rolls(46, 8000, 2);
    expect(rollCast(hit, { month: 12, level: 1, pole: WOODEN })).toEqual({ d100: 46, caught: { fish: "buttermilk-catfish", rarity: "uncommon" } });
    expect(hit.sides).toEqual([100, RARITY_SIDES, 2]);
    const miss = rolls(45);
    expect(rollCast(miss, { month: 12, level: 1, pole: WOODEN })).toEqual({ d100: 45, caught: null });
    expect(miss.sides).toEqual([100]);
  });

  it("level, pole and blessing make a bite likelier, and never change the rarity", () => {
    const best = { month: 3, level: 40, pole: bestTool("fishing-pole", ["necronium-fishing-pole"])! } as const;
    expect(rollCast(rolls(2, 1, 1), best).caught).not.toBeNull();
    for (const roll of [1, 5026, 5027, 8526, 8527, 9826, 9827, 9976, 9977, 9996, 9997, 10000])
      expect(rollCast(rolls(100, roll, 1), best).caught!.rarity).toBe(rollCast(rolls(100, roll, 1), { month: 12, level: 1, pole: WOODEN }).caught!.rarity);
  });
});

describe("FISH-6, FISH-7: the fish", () => {
  it("two or more of each rarity, all in the Fish list, and Gill pays the same for a rarity's", () => {
    const pay = RARITIES.map((r) => {
      const prices = new Set(FISH_BY_RARITY[r].map((id) => balance.shops.buys.gill[id]));
      expect(FISH_BY_RARITY[r].length).toBeGreaterThanOrEqual(2);
      expect(prices.size).toBe(1);
      for (const id of FISH_BY_RARITY[r]) expect([FISH.includes(id), rarityOf(id)]).toEqual([true, r]);
      return [...prices][0];
    });
    expect(pay).toEqual([5, 15, 40, 100, 500, 2500]);
  });

  it("the seasonal fish have no rarity", () => {
    for (const { fish } of PONDS) expect(rarityOf(fish)).toBeNull();
    expect(rarityOf("stone")).toBeNull();
  });
});
