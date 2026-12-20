import { describe, expect, it } from "vitest";
import {
  ENEMIES,
  ENEMY_HP,
  ESCAPE_FROM,
  attackDamage,
  enemyAt,
  enemyHit,
  resolveTurn,
  rollEncounter,
  startsBattle,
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

describe("COMBAT-1, COMBAT-2: who you meet, and when", () => {
  it("each activity has its own enemy and drop; never the farm", () => {
    expect(ENEMIES).toEqual({
      rattlebones: { name: "Rattlebones", drop: "bone" },
      "pond-serpent": { name: "Pond Serpent", drop: "serpent-scale" },
      sasquatch: { name: "Sasquatch", drop: "tuft-of-fur" },
    });
    expect([enemyAt("mining"), enemyAt("fishing"), enemyAt("foraging")]).toEqual(["rattlebones", "pond-serpent", "sasquatch"]);
    expect(ENEMY_HP).toBe(6);
  });

  it("a d20: 1 to 4 starts a battle (boundaries 4 and 5; docs/design/time.md changed it from 1)", () => {
    const r = dice(0, 1, 19);
    expect([rollEncounter(r), rollEncounter(r), rollEncounter(r)]).toEqual([1, 2, 20]);
    expect(r.sizes).toEqual([20, 20, 20]);
    expect([startsBattle(1), startsBattle(4), startsBattle(5), startsBattle(20)]).toEqual([true, true, false, false]);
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
  it(`a d100 of ${ESCAPE_FROM} or more escapes (docs/design/skills.md), with no drop and no hit`, () => {
    expect(resolveTurn({ enemy: "pond-serpent", enemyHp: 6, health: 4 }, "run", dice(50))).toEqual({
      enemyHp: 6,
      health: 4,
      status: "fled",
      events: [{ type: "escaped" }],
    });
  });

  it("50 fails, and the enemy hits back", () => {
    expect(resolveTurn({ enemy: "pond-serpent", enemyHp: 6, health: 4 }, "run", dice(49, 0))).toEqual({
      enemyHp: 6,
      health: 3,
      status: "active",
      events: [{ type: "no_escape" }, { type: "enemy_hit", amount: 1 }],
    });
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

  it("a failed run can lose too, and health never goes below 0 on the way", () => {
    expect(resolveTurn({ enemy: "sasquatch", enemyHp: 2, health: 1 }, "run", dice(0, 1))).toMatchObject({ health: 1, status: "lost" });
  });
});
