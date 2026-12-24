import { describe, expect, it } from "vitest";
import { MERCHANTS, SEED_PRICE, STARTERS, isPurchaseQuantity, isSaleQuantity, priceAt, stockFor, stockPrice } from "../../src/game/merchants";
import { type ToolKind, toolsOf } from "../../src/shared/tools";

// Covers the prices of docs/design/town.md (AC-3) and 026-rocky-mcpebble.md (AC-3), and
// what can be sold (pure logic).

/** TOWN-7: a tool's Stone to Diamond tiers as a shop lists them (tool-bonuses.test.ts pins the prices). */
const better = (kind: ToolKind) => toolsOf(kind).filter((t) => t.price).map(({ itemId, price }) => ({ itemId, price }));

describe("TOWN-2: Gill's prices", () => {
  it("FISH-6: 5 to 2,500 by rarity, the seasonal fish 50", () => {
    expect(MERCHANTS.gill).toEqual({ trout: 5, "puddle-perch": 5, "clover-carp": 15, "buttermilk-catfish": 15, "honeycomb-bream": 40, "bluebell-betta": 40, "thunder-pike": 100, "lanternfin": 100, "golden-peach-koi": 500, "moonlit-sturgeon": 500, "starfall-dragonfish": 2500, "aurora-ray": 2500, "bloom-bass": 50, "sunburn-trout": 50, "pumpkin-perch": 50, "frostbite-flounder": 50 });
    expect(priceAt("gill", "trout")).toBe(5);
  });

  it("he buys nothing else", () => {
    for (const id of ["gold", "fishing-pole", "stone", "bloomstone", "toString", 5]) expect(priceAt("gill", id)).toBeNull();
  });
});

describe("TOWN-2: Rocky's prices", () => {
  it("what the mine gives, dearer the deeper it is; no Sand", () => {
    expect(MERCHANTS.rocky).toEqual({
      stone: 2,
      coal: 5,
      "copper-ore": 8,
      "iron-ore": 10,
      "gold-ore": 25,
      "uncut-diamond": 50,
      "darksteel-ore": 75,
      "mythreal-ore": 100,
      "adamantine-ore": 150,
      "necronium-ore": 200,
      "uncut-bloomstone": 50,
      "uncut-sunburst-ruby": 50,
      "uncut-amberleaf": 50,
      "uncut-frost-sapphire": 50,
    });
    expect(priceAt("rocky", "uncut-frost-sapphire")).toBe(50);
    expect(priceAt("rocky", "sand")).toBeNull();
  });

  it("GATHER-11: he buys no cut jewels, fish or tools", () => {
    for (const id of ["bloomstone", "sunburst-ruby", "amberleaf", "frost-sapphire", "trout", "bloom-bass", "pickaxe", "gold", "hasOwnProperty"]) expect(priceAt("rocky", id)).toBeNull();
  });
});

describe("TOWN-2, TOWN-5: what they sell", () => {
  it("TOWN-7: free starters, and an Iron tool; every other tier is only made", () => {
    expect(STARTERS).toEqual({ gill: "fishing-pole", rocky: "pickaxe", petunia: "watering-can", walter: "axe", marnie: "sword", daisy: "milk-pail" }); // timber: docs/design/town.md; marnie: docs/design/town.md; daisy: docs/design/animals.md
    expect(stockFor("walter", "winturr")).toEqual([
      { itemId: "axe", price: 0 },
      { itemId: "iron-axe", price: 1000 },
    ]);
    expect(MERCHANTS.marnie).toMatchObject({ bone: 15, "serpent-scale": 15, "tuft-of-fur": 15 }); // docs/design/town.md
    expect(stockFor("marnie", "sprong")).toEqual([{ itemId: "sword", price: 0 }, ...better("sword")]); // docs/design/town.md
    expect(MERCHANTS.walter).toEqual({ "oak-wood": 2, "fairy-truffle": 50, "golden-honeycomb": 50, "royal-acorn": 50, "frostcap-mushroom": 50 });
    expect(stockFor("gill", "sprong")).toEqual([
      { itemId: "fishing-pole", price: 0 },
      { itemId: "iron-fishing-pole", price: 1000 },
    ]);
    expect(stockFor("rocky", "winturr")).toEqual([
      { itemId: "pickaxe", price: 0 },
      { itemId: "iron-pickaxe", price: 1000 },
    ]);
    expect(stockPrice("gill", "fishing-pole", "fumble")).toBe(0);
  });

  it("Petunia: this season's seeds at 10 Peachies, none in Winter", () => {
    expect(SEED_PRICE).toBe(10);
    expect(stockFor("petunia", "sprong")).toEqual([
      { itemId: "watering-can", price: 0 },
      ...better("watering-can"),
      { itemId: "strawberry-seeds", price: 10 },
      { itemId: "coffee-seeds", price: 10 },
      { itemId: "thistle-seeds", price: 10 },
    ]);
    expect(stockPrice("petunia", "peach-seeds", "soomer")).toBe(10);
    expect(stockPrice("petunia", "peach-seeds", "sprong")).toBeNull();
    expect(stockFor("petunia", "fumble").map((s) => s.itemId)).toEqual(["watering-can", ...better("watering-can").map((s) => s.itemId), "pumpkin-seeds", "coffee-seeds", "thistle-seeds"]);
    expect(stockFor("petunia", "winturr")).toEqual([{ itemId: "watering-can", price: 0 }, ...better("watering-can")]);
  });

  it("nothing else", () => {
    for (const id of ["pickaxe", "trout", "gold", "constructor", 3]) expect(stockPrice("gill", id, "sprong")).toBeNull();
    expect(stockPrice("rocky", "fishing-pole", "sprong")).toBeNull();
  });

  it("purchase quantities: 1 to 99", () => {
    expect([1, 5, 99, 0, 100, 1.5, "5"].map(isPurchaseQuantity)).toEqual([true, true, true, false, false, false, false]);
  });
});

describe("TOWN-2: Petunia's prices", () => {
  it("CREAM-3: Mayonnaise and Cheese pay 15 more than what goes in them", () => {
    const { milk, egg, mayonnaise, cheese } = MERCHANTS.daisy as Record<string, number>;
    expect(mayonnaise! - milk! - egg!).toBe(15);
    expect(cheese! - milk! - MERCHANTS.petunia!.thistle!).toBe(15);
  });

  it("she buys the five crops for 80 each, nothing else", () => {
    expect(MERCHANTS.petunia).toEqual({ strawberry: 80, peach: 80, pumpkin: 80, "coffee-beans": 80, thistle: 80 });
    expect(priceAt("petunia", "strawberry-seeds")).toBeNull();
    expect(priceAt("petunia", "trout")).toBeNull();
  });
});

describe("TOWN-3, TOWN-5: quantities", () => {
  it.each([
    [1, true],
    [40, true],
    [0, false],
    [-1, false],
    [1.5, false],
    ["2", false],
  ])("%s is %s", (q, ok) => {
    expect(isSaleQuantity(q)).toBe(ok);
  });
});
