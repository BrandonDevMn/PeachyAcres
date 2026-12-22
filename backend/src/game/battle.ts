import type { RandomInt } from "./character";
import type { Tool } from "../shared/tools";
import type { Food } from "../shared/food";
import type { ItemId } from "../shared/items";
import type { BattleEvent, BattleStatus, EnemyId, RealMonth } from "../shared/types";
import { encounterUpTo } from "./blessings";
import { successFrom } from "./skills";
import { balance } from "../shared/balance";

const C = balance.combat;

// Battles, docs/design/combat.md. Pure: no I/O. The numbers are balance.combat.

/** The three enemies, where they live, and what each drops on a win. */
export const ENEMIES = {
  rattlebones: { name: "Rattlebones", drop: "bone" },
  "pond-serpent": { name: "Pond Serpent", drop: "serpent-scale" },
  sasquatch: { name: "Sasquatch", drop: "tuft-of-fur" },
} as const satisfies Record<EnemyId, { name: string; drop: ItemId }>;

export type Activity = "mining" | "fishing" | "foraging";
const AT: Record<Activity, EnemyId> = { mining: "rattlebones", fishing: "pond-serpent", foraging: "sasquatch" };

/** Every enemy's health. */
export const ENEMY_HP = C.enemyHealth;
/** The lowest d100 roll that escapes at Combat level 1 (SKILL-4: Run is a d100, 1 lower per level). */
export const ESCAPE_FROM = successFrom(1);

/** Who you meet while doing an activity. Farming has none. */
export const enemyAt = (activity: Activity): EnemyId => AT[activity];

/** The d20 a gather that finds nothing rolls (COMBAT-1); the month decides how high starts a battle (TIME-8). */
export const rollEncounter = (r: RandomInt): number => r(20) + 1;
export const startsBattle = (d20: number, month: RealMonth = 12): boolean => d20 <= encounterUpTo(month);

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
  combatLevel = 1,
  /** The Sword in use, or null without one (then only Run). */
  sword: Pick<Tool, "attackBonus" | "bonus"> | null = null,
): TurnResult {
  const events: BattleEvent[] = [];
  let enemyHp = state.enemyHp;
  let healed = state.health;
  if (typeof action === "object") {
    healed += action.gain.health;
    events.push({ type: "ate", itemId: action.ate, ...action.gain });
  } else if (action === "attack") {
    const damage = attackDamage(r, sword?.attackBonus);
    enemyHp = Math.max(0, enemyHp - damage);
    events.push({ type: "you_hit", amount: damage });
    if (enemyHp === 0) {
      events.push({ type: "won", drop: ENEMIES[state.enemy].drop });
      return { enemyHp, health: state.health, status: "won", events };
    }
  } else if (r(100) + 1 >= successFrom(combatLevel, sword?.bonus)) {
    events.push({ type: "escaped" });
    return { enemyHp, health: state.health, status: "fled", events };
  } else {
    events.push({ type: "no_escape" });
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
