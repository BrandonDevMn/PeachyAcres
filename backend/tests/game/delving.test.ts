import { describe, expect, it } from "vitest";
import { deepestOf, levelAsked, pickMonster } from "../../src/game/delving";
import { DUNGEON, isStrong, monsterHealth } from "../../src/shared/delving";

// Covers docs/design/delving.md (pure logic).

describe("DELVE-1: the dungeon", () => {
  it("Mosslantern Depths", () => expect(DUNGEON).toMatchObject({ id: "mosslantern-depths", name: "Mosslantern Depths" }));
});

describe("DELVE-3: who waits there", () => {
  it("one of the three, each as likely", () => {
    const sizes: number[] = [];
    expect([0, 1, 2].map((n) => pickMonster((size) => (sizes.push(size), n)))).toEqual(["rattlebones", "pond-serpent", "sasquatch"]);
    expect(sizes).toEqual([3, 3, 3]);
  });
});

describe("DELVE-4: health by level", () => {
  it("5 and 1 a level, double on every fifth", () => {
    expect([1, 4, 5, 6, 9, 10, 15, 100].map(monsterHealth)).toEqual([6, 9, 20, 11, 14, 30, 40, 210]);
    expect([4, 5, 6, 10].map(isStrong)).toEqual([false, true, false, true]);
  });
});

describe("DELVE-2, DELVE-5: levels", () => {
  it("the deepest is one past the last cleared; none asked for means it", () => {
    expect([deepestOf(0), deepestOf(6)]).toEqual([1, 7]);
    expect([levelAsked(undefined, 7), levelAsked(3, 7), levelAsked(7, 7), levelAsked(8, 7)]).toEqual([7, 3, 7, "locked"]);
    for (const odd of [0, -1, 1.5, "3", null, NaN]) expect(levelAsked(odd, 7)).toBe("bad");
  });
});
