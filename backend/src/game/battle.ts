import type { RandomInt } from "./character";
import type { Food } from "../shared/food";
import type { ItemId } from "../shared/items";
import type { BattleEvent, BattleStatus, EnemyId } from "../shared/types";
import { balance } from "../shared/balance";
import { BOSSES, type BossId } from "../shared/bosses";
import { type Element, type Spell, isWeakTo } from "../shared/magic";
import { MONSTER_MOVES, type MoveId, hitChance, monsterStats } from "../shared/combat";

const C = balance.combat;

// Battles, docs/design/combat.md. Pure: no I/O. The numbers are balance.combat.

/** Every enemy, and what each drops on a win: Delving's three, and the mine's bosses. */
export const ENEMIES = {
  rattlebones: { name: "Rattlebones", drop: "bone" },
  "pond-serpent": { name: "Pond Serpent", drop: "serpent-scale" },
  sasquatch: { name: "Sasquatch", drop: "tuft-of-fur" },
  ...(Object.fromEntries(BOSSES.map(({ id, name, drop }) => [id, { name, drop }])) as Record<BossId, { name: string; drop: ItemId }>),
} as const satisfies Record<EnemyId, { name: string; drop: ItemId }>;

/** A weapon or a move (COMBAT-13, COMBAT-14). */
export interface Weapon {
  damageDie: number;
  damageBonus: number;
  attackBonus: number;
}

/** COMBAT-13, COMBAT-14: one attack, by anyone on anyone: the damage it does, or null for a miss (then no damage is rolled). */
export function strike(r: RandomInt, attacker: { skill: number; weapon: Weapon }, target: { defense: number; armor: number }): number | null {
  const { weapon } = attacker;
  if (r(100) + 1 > hitChance(attacker.skill, weapon.attackBonus, target.defense)) return null;
  return Math.max(C.leastDamage, r(weapon.damageDie) + 1 + weapon.damageBonus - target.armor);
}

/** The player in a fight: their Combat level, and what the Sword and armor in use give. */
export interface Fighter {
  skill: number;
  /** None in use: no Attack is asked for. */
  sword: { attackBonus: number; damageBonus: number; element?: Element | null } | null;
  armor: number;
  /** MAGIC-10: an element the armor blocks more of. */
  guard?: { element: Element; block: number } | null;
}

/** COMBAT-18: the first move that's ready, rolling the recharge die of each on the way. */
export function pickMove(r: RandomInt, enemy: EnemyId): MoveId {
  const moves = MONSTER_MOVES[enemy];
  return moves.find((id) => C.moves[id].rechargeDie === 0 || r(C.moves[id].rechargeDie) === 0) ?? moves.at(-1)!;
}

/** COMBAT-16, MAGIC-10: what the armor takes off a hit of this element, or of none. */
export const blocked = (you: Fighter, element: Element | null): number => you.armor + (element && you.guard?.element === element ? you.guard.block : 0);

/** The monster's turn: its attack on you, of its own element if it has one (COMBAT-21). */
export function monsterTurn(r: RandomInt, enemy: EnemyId, level: number, you: Fighter, element: Element | null = C.attacksWith[enemy] ?? null): Extract<BattleEvent, { type: "enemy_hit" | "enemy_miss" }> {
  const stats = monsterStats(enemy, level);
  const move = pickMove(r, enemy);
  const m = C.moves[move];
  const amount = strike(r, { skill: stats.offense, weapon: { ...m, damageBonus: m.damageBonus + stats.damageBonus } }, { defense: you.skill, armor: blocked(you, element) });
  return amount === null ? { type: "enemy_miss", move } : { type: "enemy_hit", amount, move };
}

/** COMBAT-15: who goes first; you on a tie. */
export function rollInitiative(r: RandomInt, skill: number, enemy: EnemyId, level: number): Extract<BattleEvent, { type: "initiative" }> {
  const you = r(C.initiativeDie) + 1 + skill;
  const theirs = r(C.initiativeDie) + 1 + monsterStats(enemy, level).initiative;
  return { type: "initiative", you, enemy: theirs, first: you >= theirs ? "you" : "enemy" };
}

export interface TurnResult {
  enemyHp: number;
  /** Your health after the turn; 1 after losing. */
  health: number;
  status: BattleStatus;
  events: BattleEvent[];
}

/** What the monster's attack leaves of you, after what already happened this turn. */
function hitBack(r: RandomInt, enemy: EnemyId, level: number, you: Fighter, enemyHp: number, health: number, events: BattleEvent[]): TurnResult {
  const back = monsterTurn(r, enemy, level, you);
  const left = Math.max(0, health - (back.type === "enemy_hit" ? back.amount : 0));
  if (left > 0) return { enemyHp, health: left, status: "active", events: [...events, back] };
  return { enemyHp, health: C.lostHealth, status: "lost", events: [...events, back, { type: "lost" }] };
}

/** COMBAT-15: how a fight opens: the roll, and the monster's attack when it won it. */
export function openFight(state: { enemy: EnemyId; enemyHp: number; health: number; level: number }, you: Fighter, r: RandomInt): TurnResult {
  const roll = rollInitiative(r, you.skill, state.enemy, state.level);
  if (roll.first === "you") return { enemyHp: state.enemyHp, health: state.health, status: "active", events: [roll] };
  return hitBack(r, state.enemy, state.level, you, state.enemyHp, state.health, [roll]);
}

/** One turn: attack, run, eat (COMBAT-7; `gain` is what the food really adds), or cast (COMBAT-19). */
export function resolveTurn(
  state: { enemy: EnemyId; enemyHp: number; health: number; level: number },
  action: "attack" | "run" | { ate: ItemId; gain: Food } | { cast: Spell },
  r: RandomInt,
  you: Fighter,
): TurnResult {
  const events: BattleEvent[] = [];
  let { enemyHp, health } = state;
  if (action === "run") {
    // COMBAT-6: always, with no hit back.
    return { enemyHp, health, status: "fled", events: [{ type: "escaped" }] };
  }
  if (typeof action === "object" && "ate" in action) {
    health += action.gain.health;
    events.push({ type: "ate", itemId: action.ate, ...action.gain });
  } else {
    const spell = typeof action === "object" ? action.cast : null;
    const weapon = spell ?? { damageDie: C.swordDie, damageBonus: you.sword?.damageBonus ?? 0, attackBonus: you.sword?.attackBonus ?? 0 };
    const hit = strike(r, { skill: you.skill, weapon }, monsterStats(state.enemy, state.level));
    const cast = spell ? { spell: spell.itemId } : {};
    const element = spell ? spell.type : (you.sword?.element ?? null); // COMBAT-19, MAGIC-10
    if (hit === null) events.push({ type: "you_miss", ...cast });
    else {
      const weak = element !== null && isWeakTo(state.enemy, element); // COMBAT-20
      const damage = weak ? hit * C.weakTimes : hit;
      enemyHp = Math.max(0, enemyHp - damage);
      events.push({ type: "you_hit", amount: damage, ...cast, ...(element && !spell ? { element } : {}), ...(weak ? { weak } : {}) });
      if (enemyHp === 0) return { enemyHp, health, status: "won", events: [...events, { type: "won", drop: ENEMIES[state.enemy].drop }] };
    }
  }
  return hitBack(r, state.enemy, state.level, you, enemyHp, health, events);
}
