import { describe, expect, it } from "vitest";
import { JEWEL_ON, SWING_ENERGY, findOutcome, rollSwing, swingRefusal, tunnelOf } from "../../src/game/mining";
import { TUNNELS, tunnelFor } from "../../src/shared/tunnels";

// Covers docs/specs/025-mining.md AC-2 and AC-3 (pure logic). The d100 and d6 are fishing's
// rollCast, tested in fishing.test.ts.

describe("AC-2: each month has its tunnel and jewel", () => {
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

describe("AC-3: what a swing finds", () => {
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

  it("10 energy a swing, the jewel on a 10 (changed from a 6 on a d6, 2026-12-18)", () => {
    expect([SWING_ENERGY, JEWEL_ON]).toEqual([10, 10]);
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

describe("Rule 4: what stops a swing, in order", () => {
  const t = tunnelFor("sprong");
  it.each([
    [{ tunnel: t, month: "soomer", hasPickaxe: false, energy: 0 }, "out_of_season"],
    [{ tunnel: t, month: "sprong", hasPickaxe: false, energy: 0 }, "no_pickaxe"],
    [{ tunnel: t, month: "sprong", hasPickaxe: true, energy: 9 }, "too_tired"],
    [{ tunnel: t, month: "sprong", hasPickaxe: true, energy: 10 }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(swingRefusal(state)).toBe(refusal);
  });
});
