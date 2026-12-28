import { balance } from "@shared/balance";
import { TRAIN_PICTURES, menuIcon } from "../icons";
import type { LiveGame } from "../rooms/game";

// Mexican Train, docs/design/mexican-train.md: pure functions. The host's phone holds the whole play; the others get it through `seenBy`.

const T = balance.train;
/** The smaller number first in a hand; on a train, the end that touches the one before it first. */
export type Domino = readonly [number, number];
type By<V> = Readonly<Record<string, V>>;
/** The shared train's place among the players' (TRAIN-5). */
export const MEXICAN = "mexican";

export interface TrainPlay {
  /** Everyone who started, clockwise. */
  seats: readonly string[];
  left: readonly string[];
  /** The number of the double in the middle. */
  center: number;
  /** Every train, by its player's seat, and the Mexican Train. */
  trains: By<readonly Domino[]>;
  /** Whose trains anyone can play on (TRAIN-6). */
  open: readonly string[];
  /** Null: not for this phone's eyes (TRAIN-18). */
  hands: By<readonly Domino[] | null>;
  counts: By<number>;
  /** Only on the host's phone. */
  boneyard: readonly Domino[];
  boneyardCount: number;
  /** TRAIN-17: somebody's dominoes went back, and the host's phone has to shuffle. */
  shuffle: boolean;
  turn: string | null;
  /** The train whose double has to be covered (TRAIN-12). */
  cover: string | null;
  /** What happened last. A drawn domino is only its player's to see. */
  last: { seat: string; did: "played" | "drew" | "passed" | "left"; train?: string; domino?: Domino | null } | null;
  /** Who played their last domino, or was the last one there. */
  winner: string | null;
}
export type TrainMove = { do: "play"; domino: Domino; train: string } | { do: "draw" };

export const isDouble = ([a, b]: Domino): boolean => a === b;
export const same = (a: Domino, b: Domino): boolean => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
export const dotsOf = (hand: readonly Domino[]): number => hand.reduce((n, [a, b]) => n + a + b, 0);
/** The number the next domino has to match. */
export const endOf = (play: TrainPlay, train: string): number => play.trains[train]?.at(-1)?.[1] ?? play.center;
export const dealtTo = (players: number): number => (T.dealt.find((d) => players <= d.players) ?? T.dealt.at(-1)!).each;
export const wholeSet = (): Domino[] => Array.from({ length: T.most + 1 }, (_, a) => Array.from({ length: T.most + 1 - a }, (_, i): Domino => [a, a + i])).flat();

function shuffled(set: readonly Domino[], random: () => number): Domino[] {
  const all = [...set];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all;
}

/** TRAIN-6, TRAIN-12: where this seat may play now, their own first. */
export function trainsFor(play: TrainPlay, seat: string): string[] {
  if (play.cover) return [play.cover];
  return [seat, MEXICAN, ...play.seats.filter((s) => s !== seat && play.open.includes(s))];
}
/** Which of those a domino fits. */
export const fitsOn = (play: TrainPlay, seat: string, domino: Domino): string[] => trainsFor(play, seat).filter((t) => domino.includes(endOf(play, t)));
export const canPlay = (play: TrainPlay, seat: string): boolean => (play.hands[seat] ?? []).some((d) => fitsOn(play, seat, d).length > 0);

function next(play: TrainPlay, seat: string): string {
  const at = play.seats.indexOf(seat);
  return [...play.seats.slice(at + 1), ...play.seats.slice(0, at + 1)].find((s) => !play.left.includes(s))!;
}
/** TRAIN-13: every domino with this number is on the table. */
function allOut(play: TrainPlay, n: number): boolean {
  const out = Object.values(play.trains).flat().filter((d) => d.includes(n)).length + (play.center === n ? 1 : 0);
  return out === T.most + 1;
}
/** TRAIN-15: no domino anybody has fits any train. One that fits only a closed train can still be played: whoever can't play opens theirs. */
function stuck(play: TrainPlay): boolean {
  if (play.boneyard.length > 0) return false;
  const ends = play.cover ? [endOf(play, play.cover)] : Object.keys(play.trains).map((t) => endOf(play, t));
  return !Object.values(play.hands).some((hand) => hand?.some((d) => ends.some((n) => d.includes(n))));
}
/** The next player's turn, or the end when nobody can go on. */
const onward = (play: TrainPlay, seat: string): TrainPlay => ({ ...play, turn: stuck(play) ? null : next(play, seat) });
/** TRAIN-8, TRAIN-11: their train opens and the turn ends. */
const opened = (play: TrainPlay, seat: string): TrainPlay => onward({ ...play, open: play.open.includes(seat) ? play.open : [...play.open, seat] }, seat);

function lay(play: TrainPlay, seat: string, domino: Domino, train: string): TrainPlay | null {
  const held = play.hands[seat]?.find((d) => same(d, domino));
  if (!held || !fitsOn(play, seat, held).includes(train)) return null;
  const end = endOf(play, train);
  const hand = play.hands[seat]!.filter((d) => d !== held);
  const now: TrainPlay = {
    ...play,
    hands: { ...play.hands, [seat]: hand },
    counts: { ...play.counts, [seat]: hand.length },
    trains: { ...play.trains, [train]: [...play.trains[train]!, held[0] === end ? held : [held[1], held[0]]] },
    // TRAIN-9.
    open: train === seat ? play.open.filter((s) => s !== seat) : play.open,
    cover: null,
    last: { seat, did: "played", train, domino: held },
  };
  if (hand.length === 0) return { ...now, turn: null, winner: seat };
  // TRAIN-11, TRAIN-13: the same player goes on, unless nobody could ever cover it.
  if (isDouble(held) && !allOut(now, end)) return { ...now, cover: train };
  return onward(now, seat);
}

function draw(play: TrainPlay, seat: string): TrainPlay | null {
  if (canPlay(play, seat)) return null; // TRAIN-7
  const [domino, ...boneyard] = play.boneyard;
  if (!domino) return opened({ ...play, last: { seat, did: "passed" } }, seat);
  const hand = [...play.hands[seat]!, domino];
  const now: TrainPlay = { ...play, boneyard, boneyardCount: boneyard.length, hands: { ...play.hands, [seat]: hand }, counts: { ...play.counts, [seat]: hand.length }, last: { seat, did: "drew", domino } };
  return canPlay(now, seat) ? now : opened(now, seat);
}

/** TRAIN-19: the most dots that fit, on their own train when it goes there. */
export function villagerMove(play: TrainPlay, seat: string): TrainMove {
  const best = [...play.hands[seat]!].filter((d) => fitsOn(play, seat, d).length > 0).sort((a, b) => dotsOf([b]) - dotsOf([a]))[0];
  return best ? { do: "play", domino: best, train: fitsOn(play, seat, best)[0]! } : { do: "draw" };
}

export interface TrainPlace {
  seat: string;
  /** From 1; the same for equal dots. */
  place: number;
  dots: number;
}
/** TRAIN-14 to TRAIN-16: everyone who stayed, in order, once it's over. */
export function placesOf(play: TrainPlay): TrainPlace[] {
  const dots = (s: string) => dotsOf(play.hands[s] ?? []);
  const rank = (s: string) => (s === play.winner ? -1 : dots(s));
  const order = play.seats.filter((s) => !play.left.includes(s)).sort((a, b) => rank(a) - rank(b));
  return order.map((seat) => ({ seat, dots: dots(seat), place: order.findIndex((s) => rank(s) === rank(seat)) + 1 }));
}

const FRUITS = Object.entries(TRAIN_PICTURES.faces).map(([id, picture]) => ({ id, name: id[0]!.toUpperCase() + id.slice(1), picture }));

export const TRAIN: LiveGame<TrainPlay, TrainMove, never> = {
  id: "mexican-train",
  name: "Mexican Train",
  about: "Dominoes: be the first to play them all",
  icon: menuIcon("mexican-train"),
  players: [2, 3, 4, 5, 6, 7, 8],
  picks: { ask: "Pick who drives your train", options: FRUITS },
  pictures: [...Object.values(TRAIN_PICTURES.engines), TRAIN_PICTURES.mexican, TRAIN_PICTURES.domino, TRAIN_PICTURES.back, TRAIN_PICTURES.station, ...Object.values(TRAIN_PICTURES.signal)],
  turnSeconds: T.turnSeconds,
  // TRAIN-2, TRAIN-4.
  start(seats, _picks, random) {
    const center = Math.floor(random() * (T.most + 1));
    const set = shuffled(wholeSet().filter(([a, b]) => a !== center || b !== center), random);
    const each = dealtTo(seats.length);
    const boneyard = set.slice(each * seats.length);
    return {
      seats,
      left: [],
      center,
      trains: Object.fromEntries([...seats, MEXICAN].map((s) => [s, []])),
      open: [],
      hands: Object.fromEntries(seats.map((s, i) => [s, set.slice(i * each, (i + 1) * each)])),
      counts: Object.fromEntries(seats.map((s) => [s, each])),
      boneyard,
      boneyardCount: boneyard.length,
      shuffle: false,
      turn: seats[Math.floor(random() * seats.length)]!,
      cover: null,
      last: null,
      winner: null,
    };
  },
  deal: (play, random) => (play.shuffle ? { ...play, boneyard: shuffled(play.boneyard, random), shuffle: false } : play),
  turn: (play) => play.turn,
  move(play, seat, move) {
    const m = move as { do?: unknown; domino?: unknown; train?: unknown } | null;
    if (play.turn !== seat || !m || typeof m !== "object") return null;
    if (m.do === "draw") return draw(play, seat);
    if (m.do !== "play" || !Array.isArray(m.domino) || m.domino.length !== 2 || typeof m.train !== "string") return null;
    return lay(play, seat, m.domino as unknown as Domino, m.train);
  },
  seconds: (_before, _move, after) => (after.turn === null ? 0 : T.showSeconds),
  // TRAIN-10.
  pass: (play, seat) => (play.turn === seat ? opened({ ...play, last: { seat, did: "passed" } }, seat) : play),
  // TRAIN-17.
  leave(play, seat) {
    if (!play.seats.includes(seat) || play.left.includes(seat)) return play;
    const boneyard = [...play.boneyard, ...(play.hands[seat] ?? [])];
    const now: TrainPlay = {
      ...play,
      left: [...play.left, seat],
      open: play.open.includes(seat) ? play.open : [...play.open, seat],
      hands: { ...play.hands, [seat]: [] },
      counts: { ...play.counts, [seat]: 0 },
      boneyard,
      boneyardCount: boneyard.length,
      shuffle: true,
      last: { seat, did: "left" },
    };
    const here = play.seats.filter((s) => !now.left.includes(s));
    if (here.length === 1) return { ...now, turn: null, winner: here[0]! };
    return play.turn === seat ? { ...now, turn: next(now, seat) } : now;
  },
  villager: (play, seat) => ({ move: villagerMove(play, seat), shows: [] }),
  skip: (play) => play,
  // TRAIN-18: at the end everyone's are shown.
  seenBy: (play, seat) => ({
    ...play,
    boneyard: [],
    hands: play.turn === null ? play.hands : Object.fromEntries(Object.entries(play.hands).map(([s, h]) => [s, s === seat ? h : null])),
    last: play.last?.did === "drew" && play.last.seat !== seat ? { ...play.last, domino: null } : play.last,
  }),
};
