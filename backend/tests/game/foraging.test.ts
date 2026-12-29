import { describe, expect, it } from "vitest";
import { forageRefusal, woodlandOf } from "../../src/game/foraging";
import { WOODLAND, WOODLANDS } from "../../src/shared/woodlands";
import { ITEMS } from "../../src/shared/items";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/gathering.md (pure logic).

const WOODEN = bestTool("axe", ["axe"])!;

describe("GATHER-1, GATHER-7: one woodland, all year", () => {
  it("Acornwhistle Woods; any woodland an old page names means it", () => {
    expect(WOODLANDS.map((w) => [w.month, w.id, w.name, w.discovery])).toEqual([
      ["sprong", "blossomwood-grove", "Blossomwood Grove", "fairy-truffle"],
      ["soomer", "sizzleleaf-forest", "Sizzleleaf Forest", "golden-honeycomb"],
      ["fumble", "tumbletwig-woods", "Tumbletwig Woods", "royal-acorn"],
      ["winturr", "shiverpine-forest", "Shiverpine Forest", "frostcap-mushroom"],
    ]);
    expect(WOODLAND).toMatchObject({ id: "acornwhistle-woods", name: "Acornwhistle Woods" });
    for (const w of [WOODLAND, ...WOODLANDS]) expect(woodlandOf(w.id)).toBe(WOODLAND);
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
    expect(WOODLANDS[1].about).toBe("A dense oak forest buzzing with bees under warm golden sunlight.");
  });

  it("the wood and the discoveries come after the ten Axes", () => {
    const from = ITEMS.findIndex((i) => i.id === "axe") + 10;
    expect(ITEMS.slice(from, from + 12).map((i) => [i.id, i.name])).toEqual([
      ["oak-wood", "Oak Wood"],
      ["maple-wood", "Maple Wood"],
      ["willow-wood", "Willow Wood"],
      ["cherry-wood", "Cherry Wood"],
      ["wood-planks", "Wood Planks"],
      ["four-leaf-clover", "Four-Leaf Clover"],
      ["walnut", "Walnut"],
      ["owl-feather", "Owl Feather"],
      ["fairy-truffle", "Fairy Truffle"],
      ["golden-honeycomb", "Golden Honeycomb"],
      ["royal-acorn", "Royal Acorn"],
      ["frostcap-mushroom", "Frostcap Mushroom"],
    ]);
  });
});

describe("GATHER-2: what stops a forage, in order", () => {
  it.each([
    [{ axe: null, energy: 1000 }, "no_axe"],
    [{ axe: WOODEN, energy: 50 }, "too_tired"],
    [{ axe: WOODEN, energy: 60 }, null],
  ] as const)("%o: %s", (state, refusal) => {
    expect(forageRefusal(state)).toBe(refusal);
  });
});
