import { describe, expect, it } from "vitest";
import { WOOD_UNTIL, forageOutcome, forageRefusal, rollForage, woodlandOf } from "../../src/game/foraging";
import { WOODLANDS, woodlandFor } from "../../src/shared/woodlands";
import { ITEMS } from "../../src/shared/items";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/gathering.md (pure logic).

const WOODEN = bestTool("axe", ["axe"])!;

describe("GATHER-1: one woodland and one discovery per season", () => {
  it("maps each month to exactly its woodland", () => {
    expect(WOODLANDS.map((w) => [w.month, w.id, w.name, w.discovery])).toEqual([
      ["sprong", "blossomwood-grove", "Blossomwood Grove", "fairy-truffle"],
      ["soomer", "sizzleleaf-forest", "Sizzleleaf Forest", "golden-honeycomb"],
      ["fumble", "tumbletwig-woods", "Tumbletwig Woods", "royal-acorn"],
      ["winturr", "shiverpine-forest", "Shiverpine Forest", "frostcap-mushroom"],
    ]);
    expect(woodlandFor("winturr").id).toBe("shiverpine-forest");
    expect(woodlandOf("tumbletwig-woods")!.month).toBe("fumble");
    expect(woodlandOf("sproutstone-tunnel")).toBeNull();
    expect(woodlandOf(7)).toBeNull();
  });

  it("the user's lines and drafted descriptions", () => {
    expect(WOODLANDS.map((w) => w.line)).toEqual([
      "Blossoms, moss and magic mushrooms",
      "Oak shade, bees and sunbeams",
      "Orange leaves and acorns",
      "Snowy pines and blue mushrooms",
    ]);
    expect(woodlandFor("soomer").about).toBe("A dense oak forest buzzing with bees under warm golden sunlight.");
  });

  it("the new items, after the crops", () => {
    expect(ITEMS.slice(ITEMS.findIndex((i) => i.id === "axe"), ITEMS.findIndex((i) => i.id === "axe") + 10).map((i) => [i.id, i.name])).toEqual([
      ["axe", "Wooden Axe"],
      ["stone-axe", "Stone Axe"],
      ["iron-axe", "Iron Axe"],
      ["gold-axe", "Gold Axe"],
      ["diamond-axe", "Diamond Axe"],
      ["oak-wood", "Oak Wood"],
      ["fairy-truffle", "Fairy Truffle"],
      ["golden-honeycomb", "Golden Honeycomb"],
      ["royal-acorn", "Royal Acorn"],
      ["frostcap-mushroom", "Frostcap Mushroom"],
    ]);
  });
});

describe("GATHER-5: what a forage finds", () => {
  const w = woodlandFor("sprong");
  it.each([
    [null, null],
    [1, "oak-wood"],
    [9, "oak-wood"],
    [10, "fairy-truffle"],
  ])("d10 %s finds %s", (d10, item) => {
    expect(forageOutcome(w, d10)).toEqual(item ? { itemId: item, quantity: 1 } : null);
  });

  it("each season's discovery only in its own woodland", () => {
    for (const wood of WOODLANDS) expect(forageOutcome(wood, 10)!.itemId).toBe(wood.discovery);
  });

  it("the dice: a d100, and on 51 or more a d10 (boundaries 50 and 51)", () => {
    const sides: number[] = [];
    const picks = (...values: number[]) => (n: number) => {
      sides.push(n);
      return values.shift()!;
    };
    expect(rollForage(picks(50, 0))).toEqual({ d100: 51, d10: 1 });
    expect(rollForage(picks(49))).toEqual({ d100: 50, d10: null });
    expect(rollForage(picks(99, 9))).toEqual({ d100: 100, d10: 10 });
    expect(sides).toEqual([100, 10, 100, 100, 10]);
    expect(WOOD_UNTIL).toBe(9);
  });
});

describe("GATHER-2: what stops a forage, in order", () => {
  const w = woodlandFor("sprong");
  it.each([
    [{ month: "soomer", axe: WOODEN, energy: 100 }, "out_of_season"],
    [{ month: "sprong", axe: null, energy: 100 }, "no_axe"],
    [{ month: "sprong", axe: WOODEN, energy: 9 }, "too_tired"],
    [{ month: "sprong", axe: WOODEN, energy: 10 }, null],
  ] as const)("%o: %s", (state, refusal) => {
    expect(forageRefusal({ woodland: w, ...state })).toBe(refusal);
  });
});
