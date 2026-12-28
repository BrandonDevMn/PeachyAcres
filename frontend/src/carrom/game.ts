import { balance } from "@shared/balance";
import { CARROM_PICTURES, menuIcon } from "../icons";
import type { LiveGame } from "../rooms/game";
import { MIDDLE, POCKETS, type Piece, QUEEN, RACK, STRIKER, type Spot, freeAlong, kindOf, putBack, slideOut, strikerAt } from "./physics";

// Carrom's rules, docs/design/carrom.md: pure functions over a plain object the phones send each other.

const C = balance.carrom;
export type Team = 0 | 1;
/** CARROM-5, CARROM-19, CARROM-20: they cleared their color, the others sank their own last piece too early, or the others sank theirs for them. */
export type WonBy = "cleared" | "early" | "given";
export interface CarromPlay {
  /** Whose turn it is, going around the board. In 2 v 2 someone whose partner left is here twice (CARROM-10). */
  turns: readonly string[];
  /** Whose turn it is of those; -1 once it's over. */
  at: number;
  /** Where everyone sits (CARROM-3): 0 the bottom, then clockwise. Two sit across from each other, and turns go counterclockwise. */
  sides: Readonly<Record<string, number>>;
  teams: Readonly<Record<string, Team>>;
  /** CARROM-16: who broke, and so has the white pieces. */
  white: Team;
  /** What's on the board. Whatever isn't here is in, or, for the queen, waiting to be covered. */
  pieces: readonly Piece[];
  /** CARROM-17: who has to cover the queen with this shot. */
  cover: string | null;
  /** Who covered the queen. */
  covered: Team | null;
  /** CARROM-8: pieces each side still has to give back. */
  owes: readonly [number, number];
  won: { team: Team; why: WonBy } | null;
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
const otherOf = (team: Team): Team => (team === 0 ? 1 : 0);
export const colorOf = (play: Pick<CarromPlay, "white">, team: Team): "white" | "black" => (play.white === team ? "white" : "black");
const idsOf = (play: Pick<CarromPlay, "white">, team: Team): number[] => RACK.map((p) => p.id).filter((id) => kindOf(id) === colorOf(play, team));
/** How many of a side's pieces are still on the board. */
export const leftOf = (play: Pick<CarromPlay, "white" | "pieces">, team: Team): number => play.pieces.filter((p) => kindOf(p.id) === colorOf(play, team)).length;
export const winnerOf = (play: CarromPlay): Team | null => (play.gone !== null ? otherOf(play.gone) : (play.won?.team ?? null));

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
/** CARROM-18: the queen this seat didn't cover is back, and the turn passes. */
const uncovered = (play: CarromPlay): CarromPlay => next(play.cover ? { ...play, cover: null, pieces: putBack(play.pieces, [QUEEN]) } : play);

/** What a shot comes to: CARROM-5, CARROM-7, CARROM-8, CARROM-17 to CARROM-20. */
function after(play: CarromPlay, seat: string, m: CarromMove): CarromPlay {
  const team = play.teams[seat]!;
  const mine = idsOf(play, team);
  const own = m.sunk.filter((id) => mine.includes(id));
  const wereIn = C.pieces - leftOf(play, team);
  const owes: [number, number] = [...play.owes];
  const back: number[] = [];
  let { covered } = play;
  let cover: string | null = null;
  if (foul(m)) {
    back.push(...own);
    if (play.cover || m.sunk.includes(QUEEN)) back.push(QUEEN);
    const here = new Set(play.pieces.map((p) => p.id));
    const before = mine.filter((id) => !here.has(id)).slice(0, C.penalty);
    back.push(...before);
    owes[team] += C.penalty - before.length;
  } else {
    const paid = own.slice(0, owes[team]);
    back.push(...paid);
    owes[team] -= paid.length;
    const queen = play.cover !== null || m.sunk.includes(QUEEN);
    if (queen && own.length) covered = team;
    else if (play.cover === null && queen && wereIn > 0) cover = seat;
    else if (queen) back.push(QUEEN);
  }
  const now: CarromPlay = { ...play, pieces: putBack(m.pieces, back), cover, covered, owes };
  const over = (winner: Team, why: WonBy): CarromPlay => ({ ...now, at: -1, won: { team: winner, why } });
  if (leftOf(now, team) === 0) return covered === null ? over(otherOf(team), "early") : over(team, "cleared");
  if (leftOf(now, otherOf(team)) === 0) return over(otherOf(team), "given");
  return !foul(m) && (own.length > 0 || cover) ? now : next(now);
}

/** CARROM-13: the best of a few shots they thought of, not quite as they meant it. */
export function villagerShot(play: CarromPlay, seat: string, random: () => number): { meant: CarromAim; aim: CarromAim } {
  const side = play.sides[seat]!;
  const team = play.teams[seat]!;
  const mine = colorOf(play, team);
  const left = leftOf(play, team);
  // Their last piece only once the queen is covered, or covers her.
  const queenFirst = left === 1 && play.covered === null && play.cover === null;
  const wants = play.pieces.filter((p) => (kindOf(p.id) === "queen" ? left < C.pieces : kindOf(p.id) === mine && !queenFirst));
  const worth = (sunk: readonly number[]): number => {
    if (sunk.includes(STRIKER)) return -2;
    return sunk.reduce((n, id) => n + (wants.some((p) => p.id === id) ? 2 : id === QUEEN ? 0 : kindOf(id) === mine ? -9 : -1), 0);
  };
  const { tries, aim: off, power: hard } = C.villager;
  let best = { along: 0, angle: 0, power: 0.7, score: -Infinity };
  for (let i = 0; i < tries; i++) {
    const along = freeAlong(play.pieces, side, random() * 2 - 1);
    const from = strikerAt(side, along);
    // At the spot behind a piece, seen from a pocket.
    const piece: Spot = wants[Math.floor(random() * wants.length)] ?? { x: MIDDLE, y: MIDDLE };
    const pocket = POCKETS[Math.floor(random() * POCKETS.length)]!;
    const long = Math.hypot(piece.x - pocket.x, piece.y - pocket.y) || 1;
    const reach = C.pieceRadius + C.strikerRadius;
    const to = { x: piece.x + ((piece.x - pocket.x) / long) * reach, y: piece.y + ((piece.y - pocket.y) / long) * reach };
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const power = 0.45 + random() * 0.5;
    const { sunk } = slideOut(play.pieces, from, angle, power);
    const score = worth(sunk);
    if (score > best.score) best = { along, angle, power, score };
  }
  const miss = () => random() * 2 - 1;
  const { along, angle, power } = best;
  return { meant: { along, angle, power }, aim: { along, angle: angle + (miss() * off * Math.PI) / 180, power: Math.min(1, Math.max(0.2, power * (1 + miss() * hard))) } };
}

export const CARROM: LiveGame<CarromPlay, CarromMove, CarromAim> = {
  id: "carrom",
  name: "Carrom",
  about: "1 v 1 or 2 v 2, clear your color",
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
    const at = Math.floor(random() * around.length) % around.length;
    return {
      turns: around,
      at,
      sides: Object.fromEntries(around.map((s, i) => [s, around.length === 2 ? i * 2 : (4 - i) % 4])),
      teams: Object.fromEntries(around.map((s) => [s, teamOf(picks[s])])),
      white: teamOf(picks[around[at]!]),
      pieces: RACK,
      cover: null,
      covered: null,
      owes: [0, 0],
      won: null,
      gone: null,
    };
  },
  turn: (play) => play.turns[play.at] ?? null,
  move(play, seat, move) {
    const m = CARROM.turn(play) === seat ? readMove(play, move) : null;
    return m && after(play, seat, m);
  },
  seconds: (_before, move) => (move ? move.seconds + 0.6 : 0),
  pass: (play, seat) => (CARROM.turn(play) === seat ? uncovered(play) : play),
  leave(play, seat) {
    if (!play.turns.includes(seat)) return play;
    const team = play.teams[seat]!;
    const partner = play.turns.find((s) => s !== seat && play.teams[s] === team);
    if (!partner) return { ...play, at: -1, gone: team };
    const now = { ...play, turns: play.turns.map((s) => (s === seat ? partner : s)) };
    return play.cover === seat ? uncovered(now) : now;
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
