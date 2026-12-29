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
import { FISH, FISH_BY_RARITY, FISH_SETS, FISH_SET_IDS, RARITIES, fishBiting, rarityOf, setOf, rarityOdds } from "../../src/shared/fish";
import { enchanted } from "../../src/shared/magic";
import { POND, PONDS } from "../../src/shared/ponds";
import { ITEMS } from "../../src/shared/items";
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
    [{ pole: WOODEN, energy: 50 }, "too_tired"],
    [{ pole: WOODEN, energy: 60 }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(castRefusal(state)).toBe(refusal);
  });
});

describe("FISH-3: the rarities and their odds", () => {
  it("are the user's, and come to exactly 100", () => {
    const odds = balance.fishing.rarityOdds;
    expect(odds).toEqual({ common: 50.26, uncommon: 35, rare: 13, epic: 1.5, legendary: 0.2, mythic: 0.04 });
    expect(RARITIES.reduce((n, r) => n + Math.round(odds[r] * 1000), 0)).toBe(RARITY_SIDES);
  });

  it("every roll counted: each rarity gets exactly its share", () => {
    const seen = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<string, number>;
    for (let roll = 1; roll <= RARITY_SIDES; roll++) seen[rarityAt(roll)]!++;
    expect(seen).toEqual({ common: 50260, uncommon: 35000, rare: 13000, epic: 1500, legendary: 200, mythic: 40 });
    expect([rarityAt(50260), rarityAt(50261), rarityAt(99960), rarityAt(99961)]).toEqual(["common", "uncommon", "legendary", "mythic"]);
  });
});

describe("FISH-2, FISH-4: a cast's rolls", () => {
  const rolls = (...dice: number[]) => {
    const sides: number[] = [];
    return Object.assign((n: number) => (sides.push(n), dice.shift()! - 1), { sides });
  };

  it("bites or not, then the rarity, then the fish; a miss rolls only once", () => {
    const hit = rolls(61, 80000, 2);
    expect(rollCast(hit, { month: 12, season: "sprong", level: 1, pole: WOODEN })).toEqual({ d100: 61, caught: { fish: "buttermilk-catfish", rarity: "uncommon" } });
    expect(hit.sides).toEqual([100, RARITY_SIDES, 10]); // 5 of Core's and 5 of Spring's
    const miss = rolls(60);
    expect(rollCast(miss, { month: 12, season: "sprong", level: 1, pole: WOODEN })).toEqual({ d100: 60, caught: null });
    expect(miss.sides).toEqual([100]);
  });

  it("a Fortune rune makes Rare and better likelier, out of Common; it adds up to 100", () => {
    expect([1.25, 1.5, 2].map((t) => rarityOdds(t))).toEqual([
      { common: 46.575, uncommon: 35, rare: 16.25, epic: 1.875, legendary: 0.25, mythic: 0.05 },
      { common: 42.89, uncommon: 35, rare: 19.5, epic: 2.25, legendary: 0.3, mythic: 0.06 },
      { common: 35.52, uncommon: 35, rare: 26, epic: 3, legendary: 0.4, mythic: 0.08 },
    ]);
    const seen = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<string, number>;
    for (let roll = 1; roll <= RARITY_SIDES; roll++) seen[rarityAt(roll, 1.25)]!++;
    expect(seen).toEqual({ common: 46575, uncommon: 35000, rare: 16250, epic: 1875, legendary: 250, mythic: 50 });
    const cast = (rune: "fortune-3" | null) => rollCast(rolls(100, 99930, 1), { month: 12, season: "sprong", level: 1, pole: enchanted("stone-fishing-pole", rune)! }).caught!.rarity;
    expect([cast(null), cast("fortune-3")]).toEqual(["legendary", "mythic"]);
  });

  it("level, tier and blessing make a bite likelier, and never change the rarity", () => {
    const best = { month: 3, season: "sprong", level: 40, pole: bestTool("fishing-pole", ["necronium-fishing-pole"])! } as const;
    expect(rollCast(rolls(2, 1, 1), best).caught).not.toBeNull();
    for (const roll of [1, 50260, 50261, 85260, 85261, 98260, 98261, 99760, 99761, 99960, 99961, 100000])
      expect(rollCast(rolls(100, roll, 1), best).caught!.rarity).toBe(rollCast(rolls(100, roll, 1), { month: 12, season: "sprong", level: 1, pole: WOODEN }).caught!.rarity);
  });
});

const SEASONS = ["sprong", "soomer", "fumble", "winturr"] as const;

describe("FISH-6: the sets", () => {
  it("five of 21: 6 Common, 5 Uncommon, 4 Rare, 3 Epic, 2 Legendary, 1 Mythic; 105 different fish, each an item", () => {
    expect(FISH_SET_IDS).toEqual(["core", ...SEASONS]);
    for (const set of FISH_SET_IDS) {
      expect(RARITIES.map((r) => FISH_SETS[set][r].length)).toEqual([6, 5, 4, 3, 2, 1]);
      for (const r of RARITIES) for (const id of FISH_SETS[set][r]) expect([rarityOf(id), setOf(id)]).toEqual([r, set]);
    }
    expect(new Set(FISH).size).toBe(105);
    const items = new Set<string>(ITEMS.map((i) => i.id));
    expect(FISH.filter((id) => !items.has(id))).toEqual([]);
    expect([rarityOf("stone"), setOf("stone")]).toEqual([null, null]);
  });

  it("Gill pays the same for every fish of a rarity", () => {
    const pay = RARITIES.map((r) => [...new Set(FISH_BY_RARITY[r].map((id) => balance.shops.buys.gill[id]))]);
    expect(pay).toEqual([[10], [30], [80], [200], [1000], [5000]]);
    expect(Object.keys(balance.shops.buys.gill)).toEqual(expect.arrayContaining([...FISH]));
  });

  it("each season's own old fish and Aurora Ray are in their seasons", () => {
    for (const { month, fish } of PONDS) expect([rarityOf(fish), setOf(fish)]).toEqual(["rare", month]);
    expect([setOf("starfall-dragonfish"), setOf("aurora-ray")]).toEqual(["core", "winturr"]);
  });
});

describe("FISH-2, FISH-9: what's in the pond", () => {
  it.each(SEASONS)("in %s, Core's and that season's fish, each as likely, and no other season's", (season) => {
    for (const r of RARITIES) expect(fishBiting(r, season)).toEqual([...FISH_SETS.core[r], ...FISH_SETS[season][r]]);
    const mythic = [1, 2].map((n) => rollCast((sides) => (sides === 100 ? 99 : sides === RARITY_SIDES ? RARITY_SIDES - 1 : n - 1), { month: 12, season, level: 1, pole: WOODEN }).caught!.fish);
    expect(mythic).toEqual(["starfall-dragonfish", FISH_SETS[season].mythic[0]]);
  });
});
