import { describe, expect, it } from "vitest";
import {
  ENEMIES,
  attackDamage,
  enemyHit,
  resolveTurn,
} from "../../src/game/battle";

// Covers docs/design/combat.md (pure logic).

/** Hands out these raw values (0-based, as randomInt does) in order, and records the dice sizes. */
function dice(...values: number[]) {
  const sizes: number[] = [];
  const r = (n: number) => {
    sizes.push(n);
    return values.shift()!;
  };
  return Object.assign(r, { sizes });
}

describe("COMBAT-2: who there is to meet", () => {
  it("three enemies, each with its drop", () => {
    expect(ENEMIES).toEqual({
      rattlebones: { name: "Rattlebones", drop: "bone" },
      "pond-serpent": { name: "Pond Serpent", drop: "serpent-scale" },
      sasquatch: { name: "Sasquatch", drop: "tuft-of-fur" },
    });
  });
});

describe("COMBAT-5: the dice", () => {
  it("your attack is a d4+1 (2 to 5); the enemy's hit a d2 (1 or 2)", () => {
    const r = dice(0, 3, 0, 1);
    expect([attackDamage(r), attackDamage(r), enemyHit(r), enemyHit(r)]).toEqual([2, 5, 1, 2]);
    expect(r.sizes).toEqual([4, 4, 2, 2]);
  });

  it("attack: the enemy hits back while it stands", () => {
    expect(resolveTurn({ enemy: "rattlebones", enemyHp: 6, health: 10 }, "attack", dice(1, 1))).toEqual({
      enemyHp: 3,
      health: 8,
      status: "active",
      events: [
        { type: "you_hit", amount: 3 },
        { type: "enemy_hit", amount: 2 },
      ],
    });
  });

  it("a lethal hit gets no hit back, and drops the keepsake", () => {
    const r = dice(3);
    expect(resolveTurn({ enemy: "sasquatch", enemyHp: 5, health: 10 }, "attack", r)).toEqual({
      enemyHp: 0,
      health: 10,
      status: "won",
      events: [
        { type: "you_hit", amount: 5 },
        { type: "won", drop: "tuft-of-fur" },
      ],
    });
    expect(r.sizes).toEqual([4]);
  });
});

describe("COMBAT-6: running", () => {
  it("always works, with nothing rolled, no drop and no hit", () => {
    const r = dice();
    expect(resolveTurn({ enemy: "pond-serpent", enemyHp: 6, health: 4 }, "run", r)).toEqual({ enemyHp: 6, health: 4, status: "fled", events: [{ type: "escaped" }] });
    expect(r.sizes).toEqual([]);
  });
});

describe("COMBAT-8, COMBAT-10: losing", () => {
  it("health reaching 0 ends it: you wake with 1 (the energy is the route's job)", () => {
    expect(resolveTurn({ enemy: "rattlebones", enemyHp: 6, health: 2 }, "attack", dice(0, 1))).toEqual({
      enemyHp: 4,
      health: 1,
      status: "lost",
      events: [
        { type: "you_hit", amount: 2 },
        { type: "enemy_hit", amount: 2 },
        { type: "lost" },
      ],
    });
  });

  it("health never goes below 0 on the way", () => {
    expect(resolveTurn({ enemy: "sasquatch", enemyHp: 9, health: 1 }, "attack", dice(0, 1))).toMatchObject({ health: 1, status: "lost" });
  });
});
