import { describe, expect, it } from "vitest";
import { GATHER_TOOLS, TOOL_KINDS, bestTool, toolInfo, toolsOf } from "../../src/shared/tools";

// Covers docs/design/gathering.md, the tool tiers (pure logic).

/** The user's order (2026-12-23). */
const TIERS = ["wooden", "stone", "copper", "iron", "gold", "diamond", "darksteel", "mythreal", "adamantine", "necronium"];

describe("SKILL-10, GATHER-8: ten tiers", () => {
  it.each([...GATHER_TOOLS, "watering-can", "sword", "milk-pail"] as const)("SKILL-16: a %s costs 60 energy a use, down to 20; FARM-11: a Watering can a tenth of that", (kind) => {
    expect(toolsOf(kind).map((t) => t.tier)).toEqual(TIERS);
    expect(toolsOf(kind).map((t) => t.itemId)).toEqual(TIERS.map((t) => (t === "wooden" ? kind : `${t}-${kind}`)));
    expect(toolsOf(kind).map((t) => t.energyPerGo)).toEqual([6, 6, 6, 5, 5, 4, 4, 3, 3, 2].map((n) => (kind === "watering-can" ? n : n * 10)));
  });

  it.each(TOOL_KINDS)("SKILL-11, TOWN-7: %s lasts 100 to 550 uses, a Watering can 1,000 to 5,500; only Wooden and Iron have a price, and no shop has armor", (kind) => {
    expect(toolsOf(kind).map((t) => t.durability)).toEqual([100, 150, 200, 250, 300, 350, 400, 450, 500, 550].map((n) => (kind === "watering-can" ? n * 10 : n)));
    expect(toolsOf(kind).filter((t) => t.price !== null).map((t) => [t.tier, t.price])).toEqual(kind === "armor" ? [] : [["wooden", 0], ["iron", kind === "sword" || kind === "milk-pail" ? 500 : 1000]]);
  });

  it("the best owned, in any order; another activity's tool doesn't count", () => {
    expect(bestTool("axe", ["iron-axe", "axe", "diamond-pickaxe"])!.itemId).toBe("iron-axe");
    expect(bestTool("axe", ["stone-axe"])!.itemId).toBe("stone-axe");
    expect(bestTool("axe", ["pickaxe", "gold"])).toBeNull();
    expect(bestTool("axe", [])).toBeNull();
  });

  it("knows a tool from another item", () => {
    expect(toolInfo("gold-pickaxe")).toMatchObject({ kind: "pickaxe", tier: "gold" });
    expect(toolInfo("sword")).toMatchObject({ kind: "sword", tier: "wooden", attackBonus: 0, energyPerGo: 60 });
    expect(toolInfo("feed")).toBeNull();
  });
});

describe("SKILL-10: what each tier adds", () => {
  it("a Fishing pole: 3 more each, up to 27", () => {
    expect(toolsOf("fishing-pole").map((t) => t.bonus)).toEqual([0, 3, 6, 9, 12, 15, 18, 21, 24, 27]);
  });
  it("a Sword and armor have none", () => {
    expect(new Set(toolsOf("armor").map((t) => t.bonus))).toEqual(new Set([0]));
    expect(new Set(toolsOf("sword").map((t) => t.bonus))).toEqual(new Set([0]));
  });
  it.each(TOOL_KINDS.filter((k) => k !== "sword" && k !== "armor" && k !== "fishing-pole"))("%s: none with a Wooden one, then 5 more each, up to 45", (kind) => {
    expect(toolsOf(kind).map((t) => t.bonus)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45]);
  });
});
