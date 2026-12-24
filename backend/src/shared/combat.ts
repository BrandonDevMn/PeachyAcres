import { balance } from "./balance";
import { type BossId, bossOf } from "./bosses";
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
  "snake-snap": "Snake Snap",
  "stony-stare": "Stony Stare",
  "creaky-clobber": "Creaky Clobber",
  "door-slam": "Door Slam",
  "belly-bump": "Belly Bump",
  "hot-breath": "Hot Breath",
  "club-bonk": "Club Bonk",
  "evil-eye": "Evil Eye",
  "gloomy-slash": "Gloomy Slash",
  "knight-night": "Knight Night",
  "fork-poke": "Fork Poke",
  "midnight-snack": "Midnight Snack",
  "mane-event": "Mane Event",
  "sting-operation": "Sting Operation",
  "staff-whack": "Staff Whack",
  "grave-mistake": "Grave Mistake",
};
/** Each monster's moves, the strongest first: it uses the first that's ready. */
export const MONSTER_MOVES: Record<EnemyId, readonly MoveId[]> = {
  rattlebones: ["rib-rattler", "bone-bonk"],
  "pond-serpent": ["tidal-chomp", "tail-slap"],
  sasquatch: ["mega-hug", "big-swat"],
  "hissy-fitz": ["stony-stare", "snake-snap"],
  "rusty-hinges": ["door-slam", "creaky-clobber"],
  scorchibald: ["hot-breath", "belly-bump"],
  "seymour-lots": ["evil-eye", "club-bonk"],
  "sir-mortimer-gloom": ["knight-night", "gloomy-slash"],
  "count-snackula": ["midnight-snack", "fork-poke"],
  "tara-rasque": ["sting-operation", "mane-event"],
  lichard: ["grave-mistake", "staff-whack"],
};

const isBoss = (enemy: EnemyId): enemy is BossId => bossOf(enemy) !== null;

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

/** COMBAT-17, DELVE-4: a monster's stats at a level. BOSS-5: a boss's, which are its own at any. */
export function monsterStats(enemy: EnemyId, level: number): MonsterStats {
  if (isBoss(enemy)) {
    const { stage: _stage, ...stats } = balance.bosses[enemy];
    return { ...stats, strong: true };
  }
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
