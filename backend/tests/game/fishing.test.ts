import { describe, expect, it } from "vitest";
import {
  LEGACY_SPOT,
  castRefusal,
  isPondId,
  pondOf,
} from "../../src/game/fishing";
import { PONDS, pondFor } from "../../src/shared/ponds";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/gathering.md docs/design/gathering.md's roll (pure logic).

const WOODEN = bestTool("fishing-pole", ["fishing-pole"])!;

describe("GATHER-1: each month has its pond and fish", () => {
  it.each([
    ["sprong", "puddlewick-pond", "Puddlewick Pond", "bloom-bass"],
    ["soomer", "sizzlewater-pond", "Sizzlewater Pond", "sunburn-trout"],
    ["fumble", "tumbleleaf-pond", "Tumbleleaf Pond", "pumpkin-perch"],
    ["winturr", "shiverdeep-pond", "Shiverdeep Pond", "frostbite-flounder"],
  ] as const)("%s: %s (%s), %s", (month, id, name, fish) => {
    expect(pondFor(month)).toMatchObject({ id, name, fish });
  });

  it("four ponds, known by id; the old Trout pond means this season's pond", () => {
    expect(PONDS).toHaveLength(4);
    expect(isPondId("puddlewick-pond")).toBe(true);
    expect(isPondId("trout-pond")).toBe(false);
    expect(LEGACY_SPOT).toBe("trout-pond");
    expect(pondOf("trout-pond", "fumble")!.id).toBe("tumbleleaf-pond");
    expect(pondOf("shiverdeep-pond", "sprong")!.id).toBe("shiverdeep-pond");
    expect(pondOf("ocean", "sprong")).toBeNull();
    expect(pondOf(7, "sprong")).toBeNull();
  });
});

describe("GATHER-2: what stops a cast, in order", () => {
  const sprong = pondFor("sprong");
  it.each([
    [{ pond: sprong, month: "soomer", pole: null, energy: 0 }, "out_of_season"],
    [{ pond: sprong, month: "sprong", pole: null, energy: 0 }, "no_fishing_pole"],
    [{ pond: sprong, month: "sprong", pole: WOODEN, energy: 9 }, "too_tired"],
    [{ pond: sprong, month: "sprong", pole: WOODEN, energy: 10 }, null],
  ] as const)("%o → %s", (state, refusal) => {
    expect(castRefusal(state)).toBe(refusal);
  });
});
