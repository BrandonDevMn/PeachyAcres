import { describe, expect, it } from "vitest";
import {
  CATCH_FROM,
  EXCLUSIVE_FROM,
  LEGACY_SPOT,
  castOutcome,
  castRefusal,
  isPondId,
  pondOf,
  rollCast,
  rollD100,
  rollD6,
} from "../../src/game/fishing";
import { PONDS, pondFor } from "../../src/shared/ponds";
import { bestTool } from "../../src/shared/tools";

// Covers docs/design/gathering.md docs/design/gathering.md's roll (pure logic).

const draws = (...values: number[]) => {
  let i = 0;
  return (max: number) => {
    const v = values[i++]!;
    expect(v).toBeLessThan(max);
    return v;
  };
};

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

describe("GATHER-5: the dice", () => {
  it("the d100 is 1 to 100 and the d6 is 1 to 6", () => {
    expect(rollD100(draws(0))).toBe(1);
    expect(rollD100(draws(99))).toBe(100);
    expect(rollD6(draws(0))).toBe(1);
    expect(rollD6(draws(5))).toBe(6);
  });

  it("a miss rolls no d6; a catch rolls one", () => {
    expect(rollCast(draws(49))).toEqual({ d100: 50, d6: null, pondFish: null });
    expect(rollCast(draws(50, 4))).toEqual({ d100: 51, d6: 5, pondFish: true });
    expect(rollCast(draws(99, 0))).toEqual({ d100: 100, d6: 1, pondFish: false });
  });

  it.each([
    [1, "trout"],
    [4, "trout"],
    [5, "bloom-bass"],
    [6, "bloom-bass"],
  ])("d6 %s at Puddlewick gives %s", (d6, item) => {
    expect(castOutcome(pondFor("sprong"), rollCast(draws(99, d6 - 1)).pondFish)).toEqual({ itemId: item, quantity: 1 });
  });

  it("no d6, no fish; the numbers", () => {
    expect(castOutcome(pondFor("winturr"), null)).toBeNull();
    expect(castOutcome(pondFor("winturr"), true)).toEqual({ itemId: "frostbite-flounder", quantity: 1 });
    expect([CATCH_FROM, EXCLUSIVE_FROM]).toEqual([51, 5]);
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
