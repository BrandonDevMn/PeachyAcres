import { describe, expect, it } from "vitest";
import { ENEMIES, type Fighter, monsterTurn, openFight, pickMove, resolveTurn, rollInitiative, strike } from "../../src/game/battle";
import { balance } from "../../src/shared/balance";
import { MONSTER_MOVES, MOVE_NAMES, hitChance, monsterStats } from "../../src/shared/combat";
import { toolInfo } from "../../src/shared/tools";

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
const you = (more: Partial<Fighter> = {}): Fighter => ({ skill: 1, sword: { attackBonus: 0, damageBonus: 0 }, armor: 0, ...more });
const foe = { enemy: "rattlebones", enemyHp: 6, health: 10, level: 1 } as const;
const MISS = 99; // a d100 of 100

describe("COMBAT-2: who there is to meet", () => {
  it("three enemies, each with its drop; the bosses are in mine-bosses.test.ts", () => {
    expect(ENEMIES).toMatchObject({
      rattlebones: { name: "Rattlebones", drop: "bone" },
      "pond-serpent": { name: "Pond Serpent", drop: "serpent-scale" },
      sasquatch: { name: "Sasquatch", drop: "tuft-of-fur" },
    });
  });
});

describe("COMBAT-13: to hit", () => {
  it("50 + skill + the weapon's bonus - defense, from 1 to 99", () => {
    expect([hitChance(1, 0, 0), hitChance(5, 2, 5), hitChance(0, 0, 90), hitChance(80, 9, 0)]).toEqual([51, 52, 1, 99]);
  });
  it("that number or lower on a d100 hits; a miss rolls no damage", () => {
    const at = (roll: number) => {
      const r = dice(roll - 1, 2);
      return [strike(r, { skill: 1, weapon: { damageDie: 6, damageBonus: 0, attackBonus: 0 } }, { defense: 0, armor: 0 }), r.sizes];
    };
    expect(at(51)).toEqual([3, [100, 6]]);
    expect(at(52)).toEqual([null, [100]]);
  });
});

describe("COMBAT-14, COMBAT-16: damage", () => {
  const hit = (face: number, damageBonus: number, armor: number) => strike(dice(0, face - 1), { skill: 1, weapon: { damageDie: 6, damageBonus, attackBonus: 0 } }, { defense: 0, armor });
  it("the die and the bonus, less the armor, and never under 1", () => {
    expect([hit(4, 2, 0), hit(4, 2, 3), hit(1, 0, 10)]).toEqual([6, 3, 1]);
  });
  it("COMBAT-11: a Sword's two bonuses are its own numbers, 5 a tier to hit and 1 to damage; armor blocks 1 to 10", () => {
    expect(["sword", "stone-sword", "necronium-sword"].map((id) => [toolInfo(id)!.attackBonus, toolInfo(id)!.damageBonus])).toEqual([[0, 0], [5, 1], [45, 9]]);
    expect(["armor", "stone-armor", "necronium-armor", "sword"].map((id) => toolInfo(id)!.armor)).toEqual([1, 2, 10, 0]);
  });
});

describe("COMBAT-15: who goes first", () => {
  it("a d20 + Combat level against a d20 + the monster's; you on a tie", () => {
    const r = dice(9, 10);
    expect(rollInitiative(r, 1, "sasquatch", 1)).toEqual({ type: "initiative", you: 11, enemy: 11, first: "you" });
    expect(r.sizes).toEqual([20, 20]);
    expect(rollInitiative(dice(9, 6), 1, "sasquatch", 10)).toEqual({ type: "initiative", you: 11, enemy: 12, first: "enemy" });
  });
  it("the monster attacks at once when it wins, and can win the fight with it", () => {
    expect(openFight(foe, you(), dice(19, 0))).toEqual({ enemyHp: 6, health: 10, status: "active", events: [expect.objectContaining({ first: "you" })] });
    expect(openFight(foe, you(), dice(0, 19, 1, 0, 3))).toEqual({
      enemyHp: 6, health: 6, status: "active",
      events: [expect.objectContaining({ first: "enemy" }), { type: "enemy_hit", amount: 4, move: "bone-bonk" }],
    });
    expect(openFight({ ...foe, health: 2 }, you(), dice(0, 19, 1, 0, 3))).toMatchObject({ health: 1, status: "lost" });
  });
});

describe("COMBAT-17: a monster's stats", () => {
  it("offense, defense and initiative every 2 levels, damage every 10, no armor", () => {
    const at = (level: number) => monsterStats("rattlebones", level);
    expect(at(1)).toEqual({ health: 6, strong: false, offense: 0, defense: 0, initiative: 0, damageBonus: 0, armor: 0 });
    expect(at(10)).toEqual({ health: 30, strong: true, offense: 5, defense: 5, initiative: 5, damageBonus: 1, armor: 0 });
    expect(at(50)).toMatchObject({ health: 110, offense: 25, defense: 25, damageBonus: 5 });
  });
});

describe("COMBAT-18: moves", () => {
  it("each monster has a strong one that recharges and a weak one that's always ready, all named", () => {
    for (const [strong, weak] of Object.values(MONSTER_MOVES)) {
      expect(balance.combat.moves[strong!]).toEqual({ damageDie: 8, damageBonus: 0, attackBonus: 0, rechargeDie: 6 });
      expect(balance.combat.moves[weak!]).toEqual({ damageDie: 4, damageBonus: 0, attackBonus: 0, rechargeDie: 0 });
    }
    expect(Object.keys(MOVE_NAMES).sort()).toEqual(Object.values(MONSTER_MOVES).flat().sort());
  });
  it("the strong one on a 1 of its recharge die, else the weak one", () => {
    const r = dice(0);
    expect(pickMove(r, "sasquatch")).toBe("mega-hug");
    expect(r.sizes).toEqual([6]);
    expect(pickMove(dice(1), "sasquatch")).toBe("big-swat");
  });
  it("its level's damage is added, and your armor and Combat level count", () => {
    const r = dice(0, 0, 7);
    expect(monsterTurn(r, "sasquatch", 10, you({ armor: 3 }))).toEqual({ type: "enemy_hit", amount: 6, move: "mega-hug" });
    expect(r.sizes).toEqual([6, 100, 8]);
    expect(monsterTurn(dice(1, 45), "sasquatch", 1, you({ skill: 5 }))).toEqual({ type: "enemy_miss", move: "big-swat" });
  });
});

describe("COMBAT-5: a turn", () => {
  it("you attack, then the enemy while it stands; both can miss", () => {
    expect(resolveTurn(foe, "attack", dice(0, 2, 1, 0, 1), you())).toEqual({
      enemyHp: 3, health: 8, status: "active",
      events: [{ type: "you_hit", amount: 3 }, { type: "enemy_hit", amount: 2, move: "bone-bonk" }],
    });
    expect(resolveTurn(foe, "attack", dice(MISS, 1, MISS), you())).toEqual({
      enemyHp: 6, health: 10, status: "active", events: [{ type: "you_miss" }, { type: "enemy_miss", move: "bone-bonk" }],
    });
  });
  it("COMBAT-9: a lethal hit gets no hit back, and drops the keepsake", () => {
    const r = dice(0, 5);
    expect(resolveTurn({ ...foe, enemy: "sasquatch" }, "attack", r, you())).toEqual({
      enemyHp: 0, health: 10, status: "won", events: [{ type: "you_hit", amount: 6 }, { type: "won", drop: "tuft-of-fur" }],
    });
    expect(r.sizes).toEqual([100, 6]);
  });
});

describe("COMBAT-6: running", () => {
  it("always works, with nothing rolled, no drop and no hit", () => {
    const r = dice();
    expect(resolveTurn({ ...foe, health: 4 }, "run", r, you())).toEqual({ enemyHp: 6, health: 4, status: "fled", events: [{ type: "escaped" }] });
    expect(r.sizes).toEqual([]);
  });
});

describe("COMBAT-8, COMBAT-10: losing", () => {
  it("health reaching 0 ends it, never below: you wake with 1 (the energy is the route's job)", () => {
    expect(resolveTurn({ ...foe, health: 1 }, "attack", dice(MISS, 0, 0, 7), you())).toEqual({
      enemyHp: 6, health: 1, status: "lost", events: [{ type: "you_miss" }, { type: "enemy_hit", amount: 8, move: "rib-rattler" }, { type: "lost" }],
    });
  });
});

describe("COMBAT-21, MAGIC-10: elements in a fight", () => {
  const worn = you({ armor: 1, guard: { element: "fire", block: 2 } });
  it("armor blocks more of its own element only, and still lets 1 through", () => {
    // The strong move's die, no; then a hit for 4.
    const hurt = (element: "fire" | "water" | null, by = worn) => (monsterTurn(dice(1, 0, 3), "rattlebones", 1, by, element) as { amount: number }).amount;
    expect([hurt(null), hurt("water"), hurt("fire")]).toEqual([3, 3, 1]);
    expect(hurt("fire", { ...worn, guard: { element: "fire", block: 6 } })).toBe(1);
  });
  it("no monster attacks with one yet", () => expect(balance.combat.attacksWith).toEqual({}));
  it("a Sword's hit says its element", () => {
    const sword = { attackBonus: 0, damageBonus: 1, element: "fire" as const };
    expect(resolveTurn(foe, "attack", dice(0, 2, 1, MISS), you({ sword })).events[0]).toEqual({ type: "you_hit", amount: 4, element: "fire" });
  });
});
