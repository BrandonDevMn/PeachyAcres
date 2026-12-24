import { balance } from "./balance";
import { isStrong, monsterHealth } from "./delving";
import type { EnemyId } from "./types";

// How a fight is worked out, docs/design/combat.md. Both sides use the same sums (COMBAT-13, COMBAT-14), so a player
// could one day fight another. Shared with the frontend, which shows the chance and the stats; the server rolls.

const C = balance.combat;

/** COMBAT-18: every monster move. */
export type MoveId = keyof typeof C.moves;
export const MOVE_NAMES: Record<MoveId, string> = {
  "bone-bonk": "Bone Bonk",
  "rib-rattler": "Rib Rattler",
  "tail-slap": "Tail Slap",
  "tidal-chomp": "Tidal Chomp",
  "big-swat": "Big Swat",
  "mega-hug": "Mega Hug",
};
/** Each monster's moves, the strongest first: it uses the first that's ready. */
export const MONSTER_MOVES: Record<EnemyId, readonly MoveId[]> = {
  rattlebones: ["rib-rattler", "bone-bonk"],
  "pond-serpent": ["tidal-chomp", "tail-slap"],
  sasquatch: ["mega-hug", "big-swat"],
};

/** COMBAT-13: the chance to hit, in percent. */
export const hitChance = (skill: number, attackBonus: number, defense: number): number =>
  Math.min(C.highestHit, Math.max(C.lowestHit, C.baseHit + skill + attackBonus - defense));

export interface MonsterStats {
  health: number;
  strong: boolean;
  offense: number;
  defense: number;
  initiative: number;
  /** Added to every move's damage, for its level. */
  damageBonus: number;
  armor: number;
}

/** COMBAT-17, DELVE-4: a monster's stats at a level. */
export function monsterStats(enemy: EnemyId, level: number): MonsterStats {
  const m = C.monsters[enemy];
  const each = (every: number) => Math.floor(level / every);
  return {
    health: monsterHealth(level),
    strong: isStrong(level),
    offense: each(m.offenseEvery),
    defense: each(m.defenseEvery),
    initiative: each(m.initiativeEvery),
    damageBonus: each(m.damageEvery),
    armor: m.armor,
  };
}
