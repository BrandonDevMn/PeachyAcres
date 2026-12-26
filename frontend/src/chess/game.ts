import { balance } from "@shared/balance";
import { CHESS_PICTURES, menuIcon } from "../icons";
import type { LiveGame } from "../rooms/game";
import { PROMOTIONS, type Position, START, type Side, type Step, after, bare, inCheck, keyOf, kindOf, other, steps, tooFew } from "./rules";

// A game of chess in a room, docs/design/chess.md: who plays which side, the turns, and how it ends.

const C = balance.chess;

/** CHESS-11. */
export type Ending = "Checkmate" | "Out of time" | "Resigned" | "Left" | "Stalemate" | "Not enough pieces" | "Same position three times" | "50 moves without progress" | "Out of time, against only a king";
export interface ChessPlay {
  seats: Readonly<Record<Side, string>>;
  now: Position;
  /** Moves by both since a pawn moved or something was taken. */
  quiet: number;
  /** Every position since then, for CHESS-5. */
  past: readonly string[];
  /** What was taken, in order. */
  taken: string;
  last: Step | null;
  /** `winner` is null for a draw. */
  end: { why: Ending; winner: Side | null } | null;
}
export type ChessMove = Step | { resign: true };

export const sideOfSeat = (play: ChessPlay, seat: string): Side | null => (play.seats.w === seat ? "w" : play.seats.b === seat ? "b" : null);
const ended = (play: ChessPlay, why: Ending, winner: Side | null): ChessPlay => ({ ...play, end: { why, winner } });

/** The step sent from another phone, if it's allowed now. */
const allowed = (now: Position, move: Partial<Step>): Step | undefined => steps(now).find((s) => s.from === move.from && s.to === move.to && s.promote === move.promote);

function take(play: ChessPlay, step: Step): ChessPlay {
  const { board, side } = play.now;
  const pawn = kindOf(board[step.from]!) === "p";
  const hit = board[step.to]! !== "." ? board[step.to]! : pawn && step.to === play.now.passed ? (side === "w" ? "p" : "P") : "";
  const now = after(play.now, step);
  const fresh = pawn || hit !== "";
  const past = [...(fresh ? [] : play.past), keyOf(now)];
  const next: ChessPlay = { ...play, now, past, quiet: fresh ? 0 : play.quiet + 1, taken: play.taken + hit, last: step };
  if (steps(now).length === 0) return inCheck(now, now.side) ? ended(next, "Checkmate", side) : ended(next, "Stalemate", null);
  if (tooFew(now.board)) return ended(next, "Not enough pieces", null);
  if (past.filter((k) => k === past.at(-1)).length >= 3) return ended(next, "Same position three times", null);
  return next.quiet >= 100 ? ended(next, "50 moves without progress", null) : next;
}

const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 } as const;
/** CHESS-10: often anything at all, and otherwise what takes the most and gives the least away at once. */
export function villagerStep(play: ChessPlay, random: () => number): Step {
  const all = steps(play.now);
  if (random() < C.villagerRandom) return all[Math.floor(random() * all.length)]!;
  let best = { step: all[0]!, score: -Infinity };
  for (const step of all) {
    const next = after(play.now, step);
    const replies = steps(next);
    const got = (s: Step, on: Position) => (on.board[s.to] === "." ? 0 : WORTH[kindOf(on.board[s.to]!)]) + (s.promote ? WORTH[s.promote] - 1 : 0);
    const loses = Math.max(0, ...replies.map((r) => got(r, next)));
    const mate = replies.length === 0 && inCheck(next, next.side);
    const score = mate ? 1000 : got(step, play.now) - loses + random();
    if (score > best.score) best = { step, score };
  }
  return best.step;
}

export const CHESS: LiveGame<ChessPlay, ChessMove, Step> = {
  id: "chess",
  name: "Chess",
  about: "For 2. Everyone else can watch",
  icon: menuIcon("chess"),
  players: [2],
  picks: {
    ask: "Pick your side",
    options: [
      { id: "w", name: "White", picture: CHESS_PICTURES.light.k },
      { id: "b", name: "Black", picture: CHESS_PICTURES.dark.k },
    ],
  },
  turnSeconds: C.turnSeconds,
  awaySeconds: C.turnSeconds,
  start(seats, picks) {
    const white = seats.find((s) => picks[s] === "w") ?? seats.find((s) => picks[s] !== "b")!;
    return { seats: { w: white, b: seats.find((s) => s !== white)! }, now: START, quiet: 0, past: [keyOf(START)], taken: "", last: null, end: null };
  },
  turn: (play) => (play.end ? null : play.seats[play.now.side]),
  move(play, seat, move) {
    if (CHESS.turn(play) !== seat || !move || typeof move !== "object") return null;
    if ("resign" in move) return ended(play, "Resigned", other(play.now.side));
    const step = allowed(play.now, move as Partial<Step>);
    return step ? take(play, step) : null;
  },
  seconds: (_before, move) => (move && "from" in move ? 0.3 : 0),
  // CHESS-4: a turn can't be passed in chess.
  pass(play, seat) {
    const side = sideOfSeat(play, seat);
    if (!side || play.end) return play;
    return bare(play.now.board, other(side)) ? ended(play, "Out of time, against only a king", null) : ended(play, "Out of time", other(side));
  },
  leave(play, seat) {
    const side = sideOfSeat(play, seat);
    return side && !play.end ? ended(play, "Left", other(side)) : play;
  },
  villager(play, _seat, _who, random) {
    const move = villagerStep(play, random);
    return { move, shows: [] };
  },
  skip: (play) => play,
};
export { PROMOTIONS };
