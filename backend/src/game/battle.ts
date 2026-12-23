import type { RandomInt } from "./character";
import type { Food } from "../shared/food";
import type { ItemId } from "../shared/items";
import type { BattleEvent, BattleStatus, EnemyId } from "../shared/types";
import { balance } from "../shared/balance";

const C = balance.combat;

// Battles, docs/design/combat.md. Pure: no I/O. The numbers are balance.combat.

/** The three enemies, and what each drops on a win. */
export const ENEMIES = {
  rattlebones: { name: "Rattlebones", drop: "bone" },
  "pond-serpent": { name: "Pond Serpent", drop: "serpent-scale" },
  sasquatch: { name: "Sasquatch", drop: "tuft-of-fur" },
} as const satisfies Record<EnemyId, { name: string; drop: ItemId }>;

/** Your attack: a d4 plus the Sword's bonus (COMBAT-11): 2 to 5 with a Wooden one. */
export const attackDamage = (r: RandomInt, bonus: number = C.attackBonus.wooden): number => r(C.attackDie) + 1 + bonus;
/** The enemy's hit back: a d2, 1 or 2. */
export const enemyHit = (r: RandomInt): number => r(C.enemyHitDie) + 1;

export interface TurnResult {
  enemyHp: number;
  /** Your health after the turn; 1 after losing. */
  health: number;
  status: BattleStatus;
  events: BattleEvent[];
}

/** One turn: attack, run, or eat (COMBAT-7; `gain` is what the food really adds). */
export function resolveTurn(
  state: { enemy: EnemyId; enemyHp: number; health: number },
  action: "attack" | "run" | { ate: ItemId; gain: Food },
  r: RandomInt,
  /** What the Sword in use adds to an Attack. */
  attackBonus?: number,
): TurnResult {
  const events: BattleEvent[] = [];
  let enemyHp = state.enemyHp;
  let healed = state.health;
  if (typeof action === "object") {
    healed += action.gain.health;
    events.push({ type: "ate", itemId: action.ate, ...action.gain });
  } else if (action === "attack") {
    const damage = attackDamage(r, attackBonus);
    enemyHp = Math.max(0, enemyHp - damage);
    events.push({ type: "you_hit", amount: damage });
    if (enemyHp === 0) {
      events.push({ type: "won", drop: ENEMIES[state.enemy].drop });
      return { enemyHp, health: state.health, status: "won", events };
    }
  } else {
    // COMBAT-6: always, with no hit back.
    events.push({ type: "escaped" });
    return { enemyHp, health: state.health, status: "fled", events };
  }
  const hit = enemyHit(r);
  const health = Math.max(0, healed - hit);
  events.push({ type: "enemy_hit", amount: hit });
  if (health === 0) {
    events.push({ type: "lost" });
    return { enemyHp, health: C.lostHealth, status: "lost", events };
  }
  return { enemyHp, health, status: "active", events };
}
