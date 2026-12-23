import { describe, expect, it } from "vitest";
import { pondFor } from "../../src/shared/ponds";
import { GATHER_TOOLS, TOOL_KINDS, bestTool, toolInfo, toolsOf } from "../../src/shared/tools";

// Covers docs/design/gathering.md, the tool tiers (pure logic).

describe("GATHER-8: five tiers, and a go uses the best one", () => {
  it.each(GATHER_TOOLS)("%s: energy 8, 7, 6, 5, 4", (kind) => {
    expect(toolsOf(kind).map((t) => [t.itemId, t.energyPerGo])).toEqual([
      [kind, 8],
      [`stone-${kind}`, 7],
      [`iron-${kind}`, 6],
      [`gold-${kind}`, 5],
      [`diamond-${kind}`, 4],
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
