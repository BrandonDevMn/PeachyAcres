// The rules of chess, docs/design/chess.md (CHESS-2, CHESS-5): pure functions over a position. The board is 64 letters, from White's far left
// (a8) row by row to h1: capitals are White's, small ones Black's, "." is empty.

export type Side = "w" | "b";
export type Kind = "k" | "q" | "r" | "b" | "n" | "p";
export type Promotion = "q" | "r" | "b" | "n";
export interface Position {
  board: string;
  side: Side;
  /** Who may still castle, of "KQkq". */
  castle: string;
  /** The square a pawn just jumped over, or -1. */
  passed: number;
}
export interface Step {
  from: number;
  to: number;
  promote?: Promotion;
}

export const START: Position = { board: "rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR", side: "w", castle: "KQkq", passed: -1 };
export const PROMOTIONS: readonly Promotion[] = ["q", "r", "b", "n"];

export const other = (side: Side): Side => (side === "w" ? "b" : "w");
export const sideOf = (piece: string): Side | null => (piece === "." ? null : piece < "a" ? "w" : "b");
export const kindOf = (piece: string): Kind => piece.toLowerCase() as Kind;
const colored = (kind: string, side: Side) => (side === "w" ? kind.toUpperCase() : kind);
const col = (at: number) => at % 8;
const row = (at: number) => Math.floor(at / 8);

const STRAIGHT = [[0, 1], [0, -1], [1, 0], [-1, 0]] as const;
const SLANTED = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const HOPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] as const;
const AROUND = [...STRAIGHT, ...SLANTED];
const SLIDES: Partial<Record<Kind, readonly (readonly [number, number])[]>> = { r: STRAIGHT, b: SLANTED, q: AROUND };

/** The square `dr` rows down and `dc` columns right, or -1 off the board. */
function off(at: number, dr: number, dc: number): number {
  const r = row(at) + dr;
  const c = col(at) + dc;
  return r < 0 || r > 7 || c < 0 || c > 7 ? -1 : r * 8 + c;
}
const ahead = (side: Side) => (side === "w" ? -1 : 1);

/** Can `by` take what stands on this square? */
export function attacked(board: string, at: number, by: Side): boolean {
  for (const [r, c] of HOPS) if (board[off(at, r, c)] === colored("n", by)) return true;
  for (const [r, c] of AROUND) if (board[off(at, r, c)] === colored("k", by)) return true;
  for (const c of [-1, 1]) if (board[off(at, -ahead(by), c)] === colored("p", by)) return true;
  for (const [ways, kind] of [[STRAIGHT, "r"], [SLANTED, "b"]] as const) {
    for (const [r, c] of ways) {
      let to = off(at, r, c);
      while (to >= 0 && board[to] === ".") to = off(to, r, c);
      if (to >= 0 && (board[to] === colored(kind, by) || board[to] === colored("q", by))) return true;
    }
  }
  return false;
}
export const kingAt = (board: string, side: Side): number => board.indexOf(colored("k", side));
export const inCheck = ({ board }: Pick<Position, "board">, side: Side): boolean => attacked(board, kingAt(board, side), other(side));

/** The position after a step that's allowed. */
export function after({ board, side, castle, passed }: Position, { from, to, promote }: Step): Position {
  const squares = [...board];
  const piece = squares[from]!;
  const kind = kindOf(piece);
  squares[from] = ".";
  squares[to] = promote ? colored(promote, side) : piece;
  if (kind === "p" && to === passed) squares[to - 8 * ahead(side)] = ".";
  if (kind === "k" && Math.abs(to - from) === 2) {
    const right = to > from;
    squares[right ? to + 1 : to - 2] = ".";
    squares[right ? to - 1 : to + 1] = colored("r", side);
  }
  // A king or rook that moved, or a rook that was taken, can't castle any more.
  const lost = [from, to].map((at) => ({ 60: "KQ", 63: "K", 56: "Q", 4: "kq", 7: "k", 0: "q" })[at] ?? "").join("");
  return {
    board: squares.join(""),
    side: other(side),
    castle: [...castle].filter((c) => !lost.includes(c)).join(""),
    passed: kind === "p" && Math.abs(to - from) === 16 ? (from + to) / 2 : -1,
  };
}

/** Every step the pieces could take, not minding the king. */
function* reach({ board, side, castle, passed }: Position): Generator<Step> {
  for (let from = 0; from < 64; from++) {
    const piece = board[from]!;
    if (sideOf(piece) !== side) continue;
    const kind = kindOf(piece);
    if (kind === "p") {
      const way = ahead(side);
      const last = side === "w" ? 0 : 7;
      const arrive = (to: number): Step[] => (row(to) === last ? PROMOTIONS.map((promote) => ({ from, to, promote })) : [{ from, to }]);
      const one = off(from, way, 0);
      if (board[one] === ".") {
        yield* arrive(one);
        if (row(from) === (side === "w" ? 6 : 1) && board[off(from, 2 * way, 0)] === ".") yield { from, to: off(from, 2 * way, 0) };
      }
      for (const c of [-1, 1]) {
        const to = off(from, way, c);
        if (to >= 0 && (sideOf(board[to]!) === other(side) || to === passed)) yield* arrive(to);
      }
      continue;
    }
    const slides = SLIDES[kind];
    for (const [r, c] of slides ?? (kind === "n" ? HOPS : AROUND)) {
      let to = off(from, r, c);
      while (to >= 0 && sideOf(board[to]!) !== side) {
        yield { from, to };
        if (!slides || board[to] !== ".") break;
        to = off(to, r, c);
      }
    }
    if (kind !== "k") continue;
    // Castling: nothing between, and the king isn't in check, goes past none and ends in none.
    const foe = other(side);
    const free = (...at: number[]) => at.every((n) => board[n] === ".");
    const safe = (...at: number[]) => at.every((n) => !attacked(board, n, foe));
    if (castle.includes(colored("k", side)) && free(from + 1, from + 2) && safe(from, from + 1, from + 2)) yield { from, to: from + 2 };
    if (castle.includes(colored("q", side)) && free(from - 1, from - 2, from - 3) && safe(from, from - 1, from - 2)) yield { from, to: from - 2 };
  }
}
/** CHESS-2: every step that's allowed. */
export const steps = (now: Position): Step[] => [...reach(now)].filter((s) => !inCheck(after(now, s), now.side));

/** Only a king left. */
export const bare = (board: string, side: Side): boolean => [...board].every((p) => sideOf(p) !== side || kindOf(p) === "k");
/** CHESS-5: nobody can checkmate with these: kings alone, with one knight or bishop, or with bishops all on one color. */
export function tooFew(board: string): boolean {
  const rest = [...board].flatMap((p, at) => (p === "." || kindOf(p) === "k" ? [] : [{ kind: kindOf(p), shade: (row(at) + col(at)) % 2 }]));
  if (rest.length <= 1) return rest.every((p) => p.kind === "n" || p.kind === "b");
  return rest.every((p) => p.kind === "b" && p.shade === rest[0]!.shade);
}
/** Two positions are the same when the pieces, the turn, castling and taking in passing are. */
export function keyOf(now: Position): string {
  const passed = now.passed >= 0 && steps(now).some((s) => s.to === now.passed && kindOf(now.board[s.from]!) === "p") ? now.passed : "";
  return `${now.board} ${now.side}${now.castle}${passed}`;
}
/** "e4": what a square is called, for reading aloud. */
export const squareName = (at: number): string => `${"abcdefgh"[col(at)]}${8 - row(at)}`;
