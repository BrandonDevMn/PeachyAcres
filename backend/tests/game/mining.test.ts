import { describe, expect, it } from "vitest";
import { JEWEL_ON, findOutcome, rollSwing, swingRefusal, tunnelOf } from "../../src/game/mining";
import { TUNNELS, tunnelFor } from "../../src/shared/tunnels";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/gathering.md (pure logic). The d100 and d6 are fishing's
// rollCast, tested in fishing.test.ts.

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

describe("GATHER-5: what a swing finds", () => {
  const t = tunnelFor("sprong");
  it.each([
    [null, null],
    [1, "stone"],
    [6, "stone"],
    [9, "stone"],
    [10, "bloomstone"],
  ])("d10 %s finds %s", (d10, item) => {
    expect(findOutcome(t, d10)).toEqual(item ? { itemId: item, quantity: 1 } : null);
  });

  it("the jewel on a 10 (changed from a 6 on a d6, 2026-12-18)", () => {
    expect(JEWEL_ON).toBe(10);
  });

  it("the dice: a d100, and on 51 or more a d10", () => {
    const sides: number[] = [];
    const picks = (...values: number[]) => (n: number) => {
      sides.push(n);
      return values.shift()!;
    };
    expect(rollSwing(picks(50, 9))).toEqual({ d100: 51, d10: 10 });
    expect(rollSwing(picks(49))).toEqual({ d100: 50, d10: null });
    expect(sides).toEqual([100, 10, 100]);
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
