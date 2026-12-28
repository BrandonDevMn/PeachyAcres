import { balance } from "@shared/balance";
import { GOLF_PICTURES, menuIcon } from "../icons";
import type { LiveGame } from "../rooms/game";
import type { VillagerId } from "../rooms/villagers";
import { COURSES, type Course, SEASONS, wayFrom } from "./courses";
import { type Lie, rollOut } from "./physics";

// Golf's rules, docs/design/golf.md: pure functions over a plain object the phones send each other.

const G = balance.golf;

export interface GolfPlay extends Lie {
  /** 0 to 3. */
  hole: number;
  /** GOLF-1: which of its season's courses each hole is. */
  picked: readonly number[];
  /** Everyone still playing, in the order they started. */
  order: readonly string[];
  turn: string | null;
  /** Shots at this hole, by seat. */
  shots: Readonly<Record<string, number>>;
  /** What each finished hole took them. */
  scores: Readonly<Record<string, readonly number[]>>;
}
export interface GolfMove extends Lie {
  /** Radians, clockwise from the right. */
  angle: number;
  /** 0 to 1. */
  power: number;
  /** How long it rolls. */
  seconds: number;
}
export interface GolfAim {
  angle: number;
  power: number;
}

export const courseOf = (play: Pick<GolfPlay, "hole" | "picked">): Course => COURSES[SEASONS[play.hole]!][play.picked[play.hole]!]!;
export const totalOf = (play: GolfPlay, seat: string): number => (play.scores[seat] ?? []).reduce((a, b) => a + b, 0);
/** GOLF-2: in the hole, or out of shots. */
export const isDone = (play: GolfPlay, seat: string): boolean => !!play.balls[seat]?.in || (play.shots[seat] ?? 0) >= G.maxShots;
/** GOLF-3: the lowest totals; ties share it. */
export function winnersOf(play: GolfPlay): string[] {
  const best = Math.min(...play.order.map((s) => totalOf(play, s)));
  return play.order.filter((s) => totalOf(play, s) === best);
}
/** GOLF-2: who shoots first moves along by one each hole. */
const firstOf = (order: readonly string[], hole: number) => order[hole % order.length]!;
/** GOLF-4: the balls as this seat shoots: their own comes onto the tee the first time. */
export const lieFor = (play: GolfPlay, seat: string): Lie => ({
  balls: play.balls[seat] ? play.balls : { ...play.balls, [seat]: { ...courseOf(play).tee, in: false } },
  broken: play.broken,
});

/** The next turn after `seat`'s, or the next hole, or the end. */
function onward(play: GolfPlay, seat: string): GolfPlay {
  const at = play.order.indexOf(seat);
  for (let i = 1; i <= play.order.length; i++) {
    const next = play.order[(at + i) % play.order.length]!;
    if (!isDone(play, next)) return { ...play, turn: next };
  }
  // GOLF-3: a ball that isn't in scores one more than the most.
  const scores = { ...play.scores };
  for (const s of play.order) scores[s] = [...(scores[s] ?? []), play.balls[s]?.in ? (play.shots[s] ?? 0) : G.maxShots + 1];
  if (play.hole === SEASONS.length - 1) return { ...play, scores, turn: null };
  const hole = play.hole + 1;
  return { hole, picked: play.picked, order: play.order, turn: firstOf(play.order, hole), balls: {}, broken: [], shots: {}, scores };
}

const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
/** A move as it came from another phone, or null when it isn't one. */
function readMove(play: GolfPlay, seat: string, move: unknown): GolfMove | null {
  const m = move as Partial<GolfMove> | null;
  if (!m || !isNumber(m.angle) || !isNumber(m.power) || !isNumber(m.seconds) || !Array.isArray(m.broken) || !m.balls || typeof m.balls !== "object") return null;
  const here = Object.keys(lieFor(play, seat).balls);
  if (Object.keys(m.balls).length !== here.length) return null;
  for (const s of here) {
    const b = m.balls[s];
    if (!b || !isNumber(b.x) || !isNumber(b.y) || typeof b.in !== "boolean") return null;
  }
  return m as GolfMove;
}

const took = (play: GolfPlay, seat: string): GolfPlay => ({ ...play, shots: { ...play.shots, [seat]: (play.shots[seat] ?? 0) + 1 } });

/** GOLF-13: a shot as its own phone plays it: the aim, and how everything ends. */
export function shotOf(play: GolfPlay, seat: string, angle: number, power: number): GolfMove {
  const { end, seconds } = rollOut(courseOf(play), lieFor(play, seat), seat, angle, power);
  return { angle, power, seconds, ...end };
}

/** GOLF-15: who plays how. Claude's picks. */
export const SKILL: Record<VillagerId, keyof typeof G.villagers> = {
  lola: "best",
  gill: "fair",
  rocky: "fair",
  marnie: "fair",
  walter: "fair",
  buddy: "fair",
  daisy: "easy",
  taylor: "easy",
  bonnie: "easy",
  petunia: "easy",
  paige: "easy",
  brewce: "easy",
};

/** GOLF-14: the best of a few shots they thought of, not quite as they meant it. */
export function villagerAim(play: GolfPlay, seat: string, who: VillagerId, random: () => number): { meant: GolfAim; aim: GolfAim } {
  const course = courseOf(play);
  const { tries, aim, power: off } = G.villagers[SKILL[who]];
  const whole = lieFor(play, seat);
  const alone: Lie = { balls: { [seat]: whole.balls[seat]! }, broken: play.broken };
  const mine = alone.balls[seat]!;
  const { next } = wayFrom(course, mine);
  const straight = Math.atan2(next.y - mine.y, next.x - mine.x);
  let best = { angle: straight, power: 0.6, far: Infinity };
  for (let i = 0; i < tries; i++) {
    // Mostly toward the hole, now and then anywhere.
    const angle = i === 0 ? straight : straight + (random() - 0.5) * (random() < 0.7 ? Math.PI : 2 * Math.PI);
    const power = 0.15 + random() * 0.85;
    const { end, splashed } = rollOut(course, alone, seat, angle, power);
    const b = end.balls[seat]!;
    const far = b.in ? 0 : wayFrom(course, b).far + (splashed ? 500 : 0);
    if (far < best.far) best = { angle, power, far };
    if (far === 0) break;
  }
  const miss = () => random() * 2 - 1;
  return {
    meant: { angle: best.angle, power: best.power },
    aim: { angle: best.angle + (miss() * aim * Math.PI) / 180, power: Math.min(1, Math.max(0.08, best.power * (1 + miss() * off))) },
  };
}

/** How long a finished hole's scores are up. */
export const SCORES_SECONDS = 3;

export const GOLF: LiveGame<GolfPlay, GolfMove, GolfAim> = {
  id: "golf",
  name: "Golf",
  about: "4 holes, one for each season",
  icon: menuIcon("golf"),
  players: [2, 3, 4, 5, 6, 7, 8],
  picks: {
    ask: "Pick your ball",
    options: [
      { id: "peach", name: "Peach", picture: GOLF_PICTURES.balls.peach },
      { id: "blueberry", name: "Blueberry", picture: GOLF_PICTURES.balls.blueberry },
      { id: "lemon", name: "Lemon", picture: GOLF_PICTURES.balls.lemon },
      { id: "plum", name: "Plum", picture: GOLF_PICTURES.balls.plum },
      { id: "cherry", name: "Cherry", picture: GOLF_PICTURES.balls.cherry },
      { id: "watermelon", name: "Watermelon", picture: GOLF_PICTURES.balls.watermelon },
      { id: "coconut", name: "Coconut", picture: GOLF_PICTURES.balls.coconut },
      { id: "blackberry", name: "Blackberry", picture: GOLF_PICTURES.balls.blackberry },
    ],
  },
  turnSeconds: G.turnSeconds,
  start: (seats, _picks, random) => ({ hole: 0, picked: SEASONS.map((s) => Math.floor(random() * COURSES[s].length) % COURSES[s].length), order: seats, turn: firstOf(seats, 0), balls: {}, broken: [], shots: {}, scores: {} }),
  turn: (play) => play.turn,
  move(play, seat, move) {
    const m = play.turn === seat ? readMove(play, seat, move) : null;
    return m && onward({ ...took(play, seat), balls: m.balls, broken: m.broken }, seat);
  },
  seconds: (before, move, after) => (move ? move.seconds + 0.4 : 0) + (after.hole !== before.hole || after.turn === null ? SCORES_SECONDS : 0),
  pass: (play, seat) => (play.turn === seat ? onward(took(play, seat), seat) : play),
  leave(play, seat) {
    if (!play.order.includes(seat)) return play;
    const moved = play.turn === seat ? onward({ ...play, shots: { ...play.shots, [seat]: G.maxShots } }, seat) : play;
    const { [seat]: _, ...balls } = moved.balls;
    const order = moved.order.filter((s) => s !== seat);
    return { ...moved, balls, order, turn: order.length === 0 ? null : moved.turn === seat ? firstOf(order, moved.hole) : moved.turn };
  },
  villager(play, seat, who, random) {
    const { meant, aim } = villagerAim(play, seat, who, random);
    return { move: shotOf(play, seat, aim.angle, aim.power), shows: [{ angle: meant.angle - 0.5, power: aim.power * 0.5 }, { angle: meant.angle + 0.15, power: aim.power * 0.8 }, aim] };
  },
  skip(play, villagers, random) {
    let now = play;
    // GOLF-16: only while people have played this hole and are done with it.
    while (now.hole === play.hole && now.turn !== null && villagers.has(now.turn) && now.order.every((s) => villagers.has(s) || isDone(now, s))) {
      const { aim } = villagerAim(now, now.turn, villagers.get(now.turn)!, random);
      now = GOLF.move(now, now.turn, shotOf(now, now.turn, aim.angle, aim.power))!;
    }
    return now;
  },
};
