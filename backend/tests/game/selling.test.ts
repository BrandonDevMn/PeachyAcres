import { describe, expect, it } from "vitest";
import { stockFor } from "../../src/game/merchants";
import { CLOTHES } from "../../src/shared/avatar";
import { balance } from "../../src/shared/balance";
import { canThrowAway } from "../../src/shared/discards";
import { ITEMS, type ItemId } from "../../src/shared/items";
import { RUNES } from "../../src/shared/magic";
import { buyerOf, priceOf, toolPrice } from "../../src/shared/selling";
import { toolInfo } from "../../src/shared/tools";

// Covers docs/design/town.md (TOWN-2, TOWN-10, TOWN-11) and items.md (ITEM-7): who buys what, and for how much.

const B = balance;
const RECIPES: Record<string, Partial<Record<string, number>>> = { ...B.crafting.recipes, ...B.kitchen.recipes, ...B.smelting.recipes, ...B.creamery.recipes, ...B.alchemy.recipes, ...B.magic.recipes };
/** Mayonnaise and Cheese pay more than what goes in, Coal is mined too, and sawing takes nothing away: they have prices of their own. */
const OWN_PRICE = ["mayonnaise", "cheese", "coal", "wood-planks"];
/** What the materials of a thing sell for, right down to what's found, grown or caught. */
const worth = (id: string): number => (RECIPES[id] && !OWN_PRICE.includes(id) ? Object.entries(RECIPES[id]).reduce((sum, [need, n]) => sum + n! * worth(need), 0) : priceOf(id as ItemId)!);

describe("TOWN-10: what a made or bought thing sells for", () => {
  it("everything with a recipe pays half of what its materials do, at least 1", () => {
    const made = Object.keys(RECIPES).filter((id) => !OWN_PRICE.includes(id));
    expect(made.length).toBeGreaterThan(70);
    for (const id of made) expect(priceOf(id as ItemId), id).toBe(Math.max(1, Math.floor(worth(id) / 2)));
  });

  it("the ones worked out by hand", () => {
    expect((["stone-pickaxe", "iron-pickaxe", "iron-armor", "necronium-watering-can", "copper-ingot", "diamond", "yogurt", "health-potion"] as const).map(priceOf)).toEqual([5, 24, 45, 211, 6, 12, 15, 11]);
  });

  it("clothes and seeds pay half of their shop price", () => {
    for (const { id } of CLOTHES) expect([buyerOf(id), priceOf(id)], id).toEqual(["taylor", B.shops.clothesPrice / 2]);
    for (const seed of ["strawberry-seeds", "peach-seeds", "pumpkin-seeds", "coffee-seeds", "thistle-seeds"] as const) expect(priceOf(seed)).toBe(B.shops.seedPrice / 2);
  });

  it("a plank pays what Oak Wood does, runes half of what goes in, a cut jewel half of an uncut one", () => {
    expect(priceOf("wood-planks")).toBe(priceOf("oak-wood"));
    expect((["efficiency-1", "luck-2", "wisdom-3", "earth-1"] as const).map(priceOf)).toEqual([100, 250, 625, 70]);
    expect(RUNES.every((r) => buyerOf(r) === "brewce")).toBe(true);
    for (const jewel of ["bloomstone", "sunburst-ruby", "amberleaf", "frost-sapphire"] as const) expect(priceOf(jewel)! * 2).toBe(priceOf(`uncut-${jewel}`));
  });

  it("no shop buys anything for as much as a shop sells it", () => {
    for (const who of ["gill", "rocky", "petunia", "walter", "marnie", "daisy"] as const)
      for (const month of ["sprong", "soomer", "fumble", "winturr"] as const)
        for (const { itemId, price } of stockFor(who, month)) if (price > 0 && priceOf(itemId) !== null) expect(priceOf(itemId)!, itemId).toBeLessThan(price);
  });
});

describe("TOWN-2, ITEM-7: what can't be sold or thrown away", () => {
  it("nobody buys Peachies, Trusty tools, Feed or Medals; everything else has one buyer", () => {
    expect(ITEMS.filter((i) => buyerOf(i.id) === null).map((i) => i.id)).toEqual(["gold", "fishing-pole", "pickaxe", "watering-can", "axe", "sword", "milk-pail", "feed"]);
    expect(buyerOf("gold-medal-1")).toBeNull();
    for (const { id } of ITEMS) expect(Object.values(B.shops.buys).filter((buys) => id in buys).length, id).toBeLessThanOrEqual(1);
  });

  it("anything can be thrown away but Trusty tools, Peachies and Medals", () => {
    expect(ITEMS.filter((i) => !canThrowAway(i.id)).map((i) => i.id)).toEqual(["gold", "fishing-pole", "pickaxe", "watering-can", "axe", "sword", "milk-pail"]);
    expect(canThrowAway("silver-medal-2")).toBe(false);
  });
});

describe("TOWN-11: a worn tool", () => {
  it("pays for the uses it has left, rounded down, and at least 1", () => {
    const iron = toolInfo("iron-pickaxe")!; // 24 new, 250 uses
    expect([250, 125, 11, 1].map((usesLeft) => toolPrice(24, { usesLeft }, iron))).toEqual([24, 12, 1, 1]);
  });
});
