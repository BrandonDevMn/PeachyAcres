import { describe, expect, it } from "vitest";
import { swingRefusal, tunnelOf } from "../../src/game/mining";
import { findDice } from "../../src/shared/chance";
import { ITEMS } from "../../src/shared/items";
import { TUNNEL, TUNNELS } from "../../src/shared/tunnels";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/gathering.md (pure logic). The dice are in gather.test.ts.

const WOODEN = bestTool("pickaxe", ["pickaxe"])!;

describe("GATHER-1, GATHER-7: one tunnel, all year", () => {
  it("Pebblepick Tunnel; any tunnel an old page names means it; unknown ids are null", () => {
    expect(TUNNEL).toMatchObject({ id: "pebblepick-tunnel", name: "Pebblepick Tunnel" });
    expect(TUNNELS).toHaveLength(4);
    for (const t of [TUNNEL, ...TUNNELS]) expect(tunnelOf(t.id)).toBe(TUNNEL);
    expect([tunnelOf("mine-shaft"), tunnelOf(undefined)]).toEqual([null, null]);
  });
});

describe("GATHER-11: the mine gives raw things only", () => {
  it("ores and Uncut Diamonds; each uncut jewel is named after its cut one", () => {
    expect(TUNNELS.map((t) => t.uncut)).toEqual(["uncut-bloomstone", "uncut-sunburst-ruby", "uncut-amberleaf", "uncut-frost-sapphire"]);
    for (const t of TUNNELS) expect(ITEMS.find((i) => i.id === t.uncut)!.name).toBe(`Uncut ${ITEMS.find((i) => i.id === t.jewel)!.name}`);
    for (const { itemId } of findDice("mining", { world: 9, stage: 9 })) expect(itemId).toMatch(/^(stone|coal|sand|.*-ore|uncut-diamond)$/);
  });
});

describe("GATHER-2: what stops a swing, in order", () => {
  it.each([
    [{ pickaxe: null, energy: 0 }, "no_pickaxe"],
    [{ pickaxe: WOODEN, energy: 50 }, "too_tired"],
    [{ pickaxe: WOODEN, energy: 60 }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(swingRefusal(state)).toBe(refusal);
  });
});
