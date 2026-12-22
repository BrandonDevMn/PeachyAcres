import { describe, expect, it } from "vitest";
import { swingRefusal, tunnelOf } from "../../src/game/mining";
import { findDice } from "../../src/shared/chance";
import { ITEMS } from "../../src/shared/items";
import { TUNNELS, tunnelFor } from "../../src/shared/tunnels";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/gathering.md (pure logic). The dice are in gather.test.ts.

const WOODEN = bestTool("pickaxe", ["pickaxe"])!;

describe("GATHER-1: each month has its tunnel and jewel", () => {
  it.each([
    ["sprong", "sproutstone-tunnel", "Sproutstone Tunnel", "bloomstone"],
    ["soomer", "sizzlepeak-tunnel", "Sizzlepeak Tunnel", "sunburst-ruby"],
    ["fumble", "crumblebrook-tunnel", "Crumblebrook Tunnel", "amberleaf"],
    ["winturr", "shiverrock-tunnel", "Shiverrock Tunnel", "frost-sapphire"],
  ] as const)("%s: %s (%s), %s", (month, id, name, jewel) => {
    expect(tunnelFor(month)).toMatchObject({ id, name, jewel });
  });

  it("four tunnels, with the user's descriptions; unknown ids are null", () => {
    expect(TUNNELS).toHaveLength(4);
    expect(tunnelFor("winturr").about).toBe("A freezing cavern filled with icicles, frozen pools, and brilliant blue crystals.");
    expect(tunnelOf("sizzlepeak-tunnel")!.month).toBe("soomer");
    expect(tunnelOf("mine-shaft")).toBeNull();
    expect(tunnelOf(undefined)).toBeNull();
  });
});

describe("GATHER-11: the mine gives raw things only", () => {
  it("each tunnel's jewel comes uncut, and no die finds a cut one", () => {
    expect(TUNNELS.map((t) => t.uncut)).toEqual(["uncut-bloomstone", "uncut-sunburst-ruby", "uncut-amberleaf", "uncut-frost-sapphire"]);
    for (const t of TUNNELS) {
      const found = findDice("mining", t.uncut, { world: 9, stage: 9 }).map((d) => d.itemId);
      expect(found).toEqual(["stone", "coal", "iron-ore", "gold-ore", t.uncut, "uncut-diamond"]);
      expect(ITEMS.find((i) => i.id === t.uncut)!.name).toBe(`Uncut ${ITEMS.find((i) => i.id === t.jewel)!.name}`);
    }
  });
});

describe("GATHER-2: what stops a swing, in order", () => {
  const t = tunnelFor("sprong");
  it.each([
    [{ tunnel: t, month: "soomer", pickaxe: null, energy: 0 }, "out_of_season"],
    [{ tunnel: t, month: "sprong", pickaxe: null, energy: 0 }, "no_pickaxe"],
    [{ tunnel: t, month: "sprong", pickaxe: WOODEN, energy: 9 }, "too_tired"],
    [{ tunnel: t, month: "sprong", pickaxe: WOODEN, energy: 10 }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(swingRefusal(state)).toBe(refusal);
  });
});
