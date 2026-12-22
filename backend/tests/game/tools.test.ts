import { describe, expect, it } from "vitest";
import { castOutcome } from "../../src/game/fishing";
import { forageOutcome, woodlandOf } from "../../src/game/foraging";
import { findOutcome, tunnelOf } from "../../src/game/mining";
import { rollAmount } from "../../src/game/tools";
import { pondFor } from "../../src/shared/ponds";
import { GATHER_TOOLS, TOOL_KINDS, bestTool, toolInfo, toolsOf } from "../../src/shared/tools";

// Covers docs/design/gathering.md, the tool tiers (pure logic).

describe("GATHER-8: five tiers, and a go uses the best one", () => {
  it.each(GATHER_TOOLS)("%s: energy 10, 9, 8, 7, 6 and dice 1 to 5", (kind) => {
    expect(toolsOf(kind).map((t) => [t.itemId, t.energyPerGo, t.findDie])).toEqual([
      [kind, 10, 1],
      [`stone-${kind}`, 9, 2],
      [`iron-${kind}`, 8, 3],
      [`gold-${kind}`, 7, 4],
      [`diamond-${kind}`, 6, 5],
    ]);
  });

  it("the best owned, in any order; another activity's tool doesn't count", () => {
    expect(bestTool("axe", ["iron-axe", "axe", "diamond-pickaxe"])!.itemId).toBe("iron-axe");
    expect(bestTool("axe", ["stone-axe"])!.itemId).toBe("stone-axe");
    expect(bestTool("axe", ["pickaxe", "gold"])).toBeNull();
    expect(bestTool("axe", [])).toBeNull();
  });

  it("knows a tool from another item", () => {
    expect(toolInfo("gold-pickaxe")).toMatchObject({ kind: "pickaxe", tier: "gold" });
    expect(toolInfo("sword")).toMatchObject({ kind: "sword", tier: "wooden", attackBonus: 1, energyPerGo: 0 });
    expect(toolInfo("feed")).toBeNull();
  });
});

describe("SKILL-10: what each tier adds", () => {
  it.each(TOOL_KINDS)("%s: 0, 5, 10, 15 and 20 points", (kind) => {
    expect(toolsOf(kind).map((t) => t.bonus)).toEqual([0, 5, 10, 15, 20]);
  });
});

describe("GATHER-9: how many a find gives", () => {
  it("rolls 1 to the tier's die; the Wooden one rolls nothing", () => {
    const sizes: number[] = [];
    const roll = (value: number) => (n: number) => (sizes.push(n), value);
    expect(rollAmount(roll(4), bestTool("axe", ["diamond-axe"])!)).toBe(5);
    expect(rollAmount(roll(0), bestTool("axe", ["diamond-axe"])!)).toBe(1);
    expect(rollAmount(roll(1), bestTool("axe", ["stone-axe"])!)).toBe(2);
    expect(rollAmount(roll(9), bestTool("axe", ["axe"])!)).toBe(1);
    expect(sizes).toEqual([5, 5, 2]);
  });

  it("the common find only: the season's own is always 1", () => {
    const five = () => 5;
    expect(castOutcome(pondFor("sprong"), false, five)).toEqual({ itemId: "trout", quantity: 5 });
    expect(castOutcome(pondFor("sprong"), true, five)).toEqual({ itemId: "bloom-bass", quantity: 1 });
    expect(findOutcome(tunnelOf("sproutstone-tunnel")!, 9, 12, five)).toEqual({ itemId: "stone", quantity: 5 });
    expect(findOutcome(tunnelOf("sproutstone-tunnel")!, 10, 12, five)).toEqual({ itemId: "bloomstone", quantity: 1 });
    expect(forageOutcome(woodlandOf("blossomwood-grove")!, 9, 12, five)).toEqual({ itemId: "oak-wood", quantity: 5 });
    expect(forageOutcome(woodlandOf("blossomwood-grove")!, 10, 12, five)).toEqual({ itemId: "fairy-truffle", quantity: 1 });
  });
});
