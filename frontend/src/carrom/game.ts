import { balance } from "@shared/balance";
import { CARROM_PICTURES, menuIcon } from "../icons";
import type { LiveGame } from "../rooms/game";
import { MIDDLE, POCKETS, type Piece, RACK, STRIKER, type Spot, freeAlong, kindOf, putBack, slideOut, strikerAt } from "./physics";

// Carrom's rules, docs/design/carrom.md: pure functions over a plain object the phones send each other.

const C = balance.carrom;
export type Team = 0 | 1;
export interface CarromPlay {
  /** Whose turn it is, going around the board. In 2 v 2 someone whose partner left is here twice (CARROM-10). */
  turns: readonly string[];
  /** Whose turn it is of those; -1 once it's over. */
  at: number;
  /** Where everyone sits (CARROM-3): 0 the bottom, then clockwise. Two sit across from each other. */
  sides: Readonly<Record<string, number>>;
  teams: Readonly<Record<string, Team>>;
  scores: readonly [number, number];
  pieces: readonly Piece[];
  /** Nobody is left on this team. */
  gone: Team | null;
}
export interface CarromAim {
  along: number;
  /** Null while the striker only slides. */
  angle: number | null;
  power: number;
}
export interface CarromMove {
  along: number;
  /** Radians, clockwise from the right, on the board as the bottom sees it. */
  angle: number;
  power: number;
  seconds: number;
  /** CARROM-12: how it ended on the phone that shot. */
  pieces: readonly Piece[];
  sunk: readonly number[];
}

/** CARROM-2: a striker's color is its team. */
const STRIKERS = [
  { id: "orange-peach", name: "Peach", picture: CARROM_PICTURES.strikers["orange-peach"] },
  { id: "teal-leaf", name: "Leaf", picture: CARROM_PICTURES.strikers["teal-leaf"] },
  { id: "orange-sun", name: "Sunflower", picture: CARROM_PICTURES.strikers["orange-sun"] },
  { id: "teal-star", name: "Star", picture: CARROM_PICTURES.strikers["teal-star"] },
] as const;
const teamOf = (striker: string | undefined): Team => (striker?.startsWith("teal") ? 1 : 0);
export const TEAM_NAMES = ["Orange", "Teal"] as const;

export const foul = (move: Pick<CarromMove, "sunk">): boolean => move.sunk.includes(STRIKER);
export const pointsOf = (sunk: readonly number[]): number => sunk.reduce((n, id) => n + (id === STRIKER ? 0 : C.points[kindOf(id)]), 0);
/** CARROM-5: the higher score wins, and a tie is shared. */
export function winnersOf(play: CarromPlay): Team[] {
  if (play.gone !== null) return [play.gone === 0 ? 1 : 0];
  const [a, b] = play.scores;
  return a === b ? [0, 1] : [a > b ? 0 : 1];
}

const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
/** A move as it came from another phone, or null when it isn't one: every piece is either sunk or still there. */
function readMove(play: CarromPlay, move: unknown): CarromMove | null {
  const m = move as Partial<CarromMove> | null;
  if (!m || ![m.along, m.angle, m.power, m.seconds].every(isNumber) || !Array.isArray(m.pieces) || !Array.isArray(m.sunk)) return null;
  if (!m.pieces.every((p: Partial<Piece> | null) => p && isNumber(p.x) && isNumber(p.y))) return null;
  const all = [...m.pieces.map((p: Piece) => p.id), ...m.sunk.filter((id: unknown) => id !== STRIKER)].sort((a, b) => a - b);
  const here = play.pieces.map((p) => p.id).sort((a, b) => a - b);
  return all.length === here.length && all.every((id, i) => id === here[i]) ? (m as CarromMove) : null;
}

/** A shot as its own phone plays it: the aim, and how everything ends. */
export function shotOf(play: CarromPlay, seat: string, along: number, angle: number, power: number): CarromMove {
  const at = freeAlong(play.pieces, play.sides[seat]!, along);
  return { along: at, angle, power, ...slideOut(play.pieces, strikerAt(play.sides[seat]!, at), angle, power) };
}

const next = (play: CarromPlay): CarromPlay => ({ ...play, at: (play.at + 1) % play.turns.length });

/** CARROM-13: the best of a few shots they thought of, not quite as they meant it. */
export function villagerShot(play: CarromPlay, seat: string, random: () => number): { meant: CarromAim; aim: CarromAim } {
  const side = play.sides[seat]!;
  const { tries, aim: off, power: hard } = C.villager;
  let best = { along: 0, angle: 0, power: 0.7, score: -Infinity };
  for (let i = 0; i < tries; i++) {
    const along = freeAlong(play.pieces, side, random() * 2 - 1);
    const from = strikerAt(side, along);
    // At the spot behind a piece, seen from a pocket.
    const piece: Spot = play.pieces[Math.floor(random() * play.pieces.length)] ?? { x: MIDDLE, y: MIDDLE };
    const pocket = POCKETS[Math.floor(random() * POCKETS.length)]!;
    const long = Math.hypot(piece.x - pocket.x, piece.y - pocket.y) || 1;
    const reach = C.pieceRadius + C.strikerRadius;
    const to = { x: piece.x + ((piece.x - pocket.x) / long) * reach, y: piece.y + ((piece.y - pocket.y) / long) * reach };
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const power = 0.45 + random() * 0.5;
    const { sunk } = slideOut(play.pieces, from, angle, power);
    const score = sunk.includes(STRIKER) ? -C.foul : pointsOf(sunk);
    if (score > best.score) best = { along, angle, power, score };
  }
  const miss = () => random() * 2 - 1;
  const { along, angle, power } = best;
  return { meant: { along, angle, power }, aim: { along, angle: angle + (miss() * off * Math.PI) / 180, power: Math.min(1, Math.max(0.2, power * (1 + miss() * hard))) } };
}

export const CARROM: LiveGame<CarromPlay, CarromMove, CarromAim> = {
  id: "carrom",
  name: "Carrom",
  about: "1 v 1 or 2 v 2, first to 160",
  icon: menuIcon("carrom"),
  players: [2, 4],
  picks: { ask: "Pick your striker", options: STRIKERS },
  // One of each color, so two are never on the same team.
  offers: (players) => (players === 2 ? STRIKERS.slice(0, 2) : STRIKERS),
  turnSeconds: C.turnSeconds,
  start(seats, picks, random) {
    // Partners across from each other: a team's players sit two places apart.
    const team = (t: Team) => seats.filter((s) => teamOf(picks[s]) === t);
    const [a, b] = [team(0), team(1)];
    const around = a.flatMap((s, i) => [s, b[i]!]);
    return {
      turns: around,
      at: Math.floor(random() * around.length) % around.length,
      sides: Object.fromEntries(around.map((s, i) => [s, around.length === 2 ? i * 2 : i])),
      teams: Object.fromEntries(around.map((s) => [s, teamOf(picks[s])])),
      scores: [0, 0],
      pieces: RACK,
      gone: null,
    };
  },
  turn: (play) => play.turns[play.at] ?? null,
  move(play, seat, move) {
    const m = CARROM.turn(play) === seat ? readMove(play, move) : null;
    if (!m) return null;
    const team = play.teams[seat]!;
    const fouled = foul(m);
    const scores: [number, number] = [...play.scores];
    scores[team] = Math.max(0, scores[team] + (fouled ? -C.foul : pointsOf(m.sunk)));
    const after: CarromPlay = { ...play, scores, pieces: fouled ? putBack(m.pieces, m.sunk.filter((id) => id !== STRIKER)) : m.pieces };
    if (scores[team] >= C.goal || after.pieces.length === 0) return { ...after, at: -1 };
    // CARROM-7: something sunk is another shot.
    return m.sunk.length > 0 && !fouled ? after : next(after);
  },
  seconds: (_before, move) => (move ? move.seconds + 0.6 : 0),
  pass: (play, seat) => (CARROM.turn(play) === seat ? next(play) : play),
  leave(play, seat) {
    if (!play.turns.includes(seat)) return play;
    const team = play.teams[seat]!;
    const partner = play.turns.find((s) => s !== seat && play.teams[s] === team);
    return partner ? { ...play, turns: play.turns.map((s) => (s === seat ? partner : s)) } : { ...play, at: -1, gone: team };
  },
  villager(play, seat, _who, random) {
    const { meant, aim } = villagerShot(play, seat, random);
    return {
      move: shotOf(play, seat, aim.along, aim.angle!, aim.power),
      shows: [{ along: aim.along * 0.5, angle: null, power: 0 }, { along: aim.along, angle: null, power: 0 }, { along: aim.along, angle: meant.angle! + 0.2, power: aim.power * 0.6 }, aim],
    };
  },
  skip: (play) => play,
};
