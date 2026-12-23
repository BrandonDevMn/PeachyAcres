import { describe, expect, it } from "vitest";
import {
  LEGACY_SPOT,
  castRefusal,
  isPondId,
  pondOf,
} from "../../src/game/fishing";
import { POND, PONDS } from "../../src/shared/ponds";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/gathering.md docs/design/gathering.md's roll (pure logic).

const WOODEN = bestTool("fishing-pole", ["fishing-pole"])!;

describe("GATHER-1, GATHER-7: one pond, all year", () => {
  it("Lazy Lure Pond; any pond an old page names means it", () => {
    expect(POND).toMatchObject({ id: "lazy-lure-pond", name: "Lazy Lure Pond" });
    expect(PONDS).toHaveLength(4);
    expect(isPondId("puddlewick-pond")).toBe(true);
    expect(isPondId("trout-pond")).toBe(false);
    for (const id of [POND.id, LEGACY_SPOT, ...PONDS.map((p) => p.id)]) expect(pondOf(id)).toBe(POND);
    expect([pondOf("ocean"), pondOf(7)]).toEqual([null, null]);
  });
});

describe("GATHER-2: what stops a cast, in order", () => {
  it.each([
    [{ pole: null, energy: 0 }, "no_fishing_pole"],
    [{ pole: WOODEN, energy: 9 }, "too_tired"],
    [{ pole: WOODEN, energy: 10 }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(castRefusal(state)).toBe(refusal);
  });
});
