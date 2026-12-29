import { describe, expect, it } from "vitest";
import { itemName } from "../../src/shared/items";
import { GATHER_TOOLS, TOOL_KINDS, bestTool, tierWord, toolInfo, toolsOf } from "../../src/shared/tools";

// Covers docs/design/gathering.md, the tool tiers (pure logic).

/** The user's order (2026-12-23). */
const TIERS = ["wooden", "stone", "copper", "iron", "gold", "diamond", "darksteel", "mythreal", "adamantine", "necronium"];

describe("SKILL-10, GATHER-8: ten tiers", () => {
  it.each([...GATHER_TOOLS, "watering-can", "sword", "milk-pail"] as const)("SKILL-16: a %s costs 60 energy a use, down to 20; FARM-11: a Watering can a tenth of that", (kind) => {
    expect(toolsOf(kind).map((t) => t.tier)).toEqual(TIERS);
    expect(toolsOf(kind).map((t) => t.itemId)).toEqual(TIERS.map((t) => (t === "wooden" ? kind : `${t}-${kind}`)));
    expect(toolsOf(kind).map((t) => t.energyPerGo)).toEqual([6, 6, 6, 5, 5, 4, 4, 3, 3, 2].map((n) => (kind === "watering-can" ? n : n * 10)));
  });

  it.each(TOOL_KINDS)("SKILL-11, TOWN-7: %s lasts 150 to 550 uses from Stone up, a Watering can ten times as many; only Trusty and Iron have a price", (kind) => {
    expect(toolsOf(kind).filter((t) => !t.lasting).map((t) => t.durability)).toEqual([150, 200, 250, 300, 350, 400, 450, 500, 550].map((n) => (kind === "watering-can" ? n * 10 : n)));
    expect(toolsOf(kind).filter((t) => t.price !== null).map((t) => [t.tier, t.price])).toEqual(kind === "armor" ? [["iron", 1000]] : [["wooden", 0], ["iron", kind === "sword" || kind === "milk-pail" ? 500 : 1000]]);
  });

  it("the best owned, in any order; another activity's tool doesn't count", () => {
    expect(bestTool("axe", ["iron-axe", "axe", "diamond-pickaxe"])!.itemId).toBe("iron-axe");
    expect(bestTool("axe", ["stone-axe"])!.itemId).toBe("stone-axe");
    expect(bestTool("axe", ["pickaxe", "gold"])).toBeNull();
    expect(bestTool("axe", [])).toBeNull();
  });

  it("SKILL-20: only the Trusty tier never wears out, and armor starts at Stone", () => {
    for (const kind of TOOL_KINDS) expect(toolsOf(kind).filter((t) => t.lasting).map((t) => [t.itemId, t.wear])).toEqual(kind === "armor" ? [] : [[kind, 0]]);
    expect(toolsOf("armor").map((t) => t.tier)).toEqual(TIERS.slice(1));
    expect([toolInfo("armor"), tierWord("wooden"), itemName("pickaxe")]).toEqual([null, "Trusty", "Trusty Pickaxe"]);
  });

  it("knows a tool from another item", () => {
    expect(toolInfo("gold-pickaxe")).toMatchObject({ kind: "pickaxe", tier: "gold" });
    expect(toolInfo("sword")).toMatchObject({ kind: "sword", tier: "wooden", attackBonus: 0, energyPerGo: 60 });
    expect(toolInfo("feed")).toBeNull();
  });
});

describe("SKILL-10: what each tier adds", () => {
  it.each(["fishing-pole", "watering-can", "milk-pail"] as const)("%s: 3 more each, up to 27", (kind) => {
    expect(toolsOf(kind).map((t) => t.bonus)).toEqual([0, 3, 6, 9, 12, 15, 18, 21, 24, 27]);
  });
  it("a Sword and armor have none", () => {
    expect(new Set(toolsOf("armor").map((t) => t.bonus))).toEqual(new Set([0]));
    expect(new Set(toolsOf("sword").map((t) => t.bonus))).toEqual(new Set([0]));
  });
  it.each(["pickaxe", "axe"] as const)("%s: none with a Trusty one, then 5 more each, up to 45", (kind) => {
    expect(toolsOf(kind).map((t) => t.bonus)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45]);
  });
});
