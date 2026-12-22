import { describe, expect, it } from "vitest";
import { forageRefusal, woodlandOf } from "../../src/game/foraging";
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
