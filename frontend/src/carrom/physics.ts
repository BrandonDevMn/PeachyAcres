import { balance } from "@shared/balance";
import { type Moving, bounce, bump } from "../rooms/physics";

// How carrom's pieces slide, docs/design/carrom.md (CARROM-12): pure functions, in steps this short whatever the screen's speed. The board
// is 400 wide with its frame, and the numbers below are where the picture has them.

const C = balance.carrom;
export const STEP = 1 / 240;
export const SIZE = 400;
export const MIDDLE = SIZE / 2;
/** From the middle: to the frame, to a pocket's middle (across, and down), to the shooting line, and half that line. */
export const FRAME = 175.5;
export const POCKET = 159;
export const LINE = 110.5;
export const HALF_LINE = 88.5;
/** Slower than this something stops. */
const STILL = 5;

export interface Spot {
  x: number;
  y: number;
}
/** 0 is the queen, 1 to 9 are white, 10 to 18 black. */
export interface Piece extends Spot {
  id: number;
}
export const POCKETS: readonly Spot[] = [-1, 1].flatMap((y) => [-1, 1].map((x) => ({ x: MIDDLE + x * POCKET, y: MIDDLE + y * POCKET })));
export const kindOf = (id: number): "queen" | "white" | "black" => (id === 0 ? "queen" : id < 10 ? "white" : "black");

/** CARROM-3: a spot as someone at the bottom sees it, turned to `side`: 0 the bottom, then clockwise: left, top, right. */
export function turned({ x, y }: Spot, side: number): Spot {
  const dx = x - MIDDLE;
  const dy = y - MIDDLE;
  return side === 0 ? { x, y } : side === 1 ? { x: MIDDLE - dy, y: MIDDLE + dx } : side === 2 ? { x: MIDDLE - dx, y: MIDDLE - dy } : { x: MIDDLE + dy, y: MIDDLE - dx };
}
/** Where a striker stands on a side's line: `along` from -1, its player's left, to 1. */
export const strikerAt = (side: number, along: number): Spot => turned({ x: MIDDLE + along * HALF_LINE, y: MIDDLE + LINE }, side);

/** CARROM-4: the queen, six around her and twelve around those, white and black in turn. */
export const RACK: readonly Piece[] = (() => {
  const gap = 2 * C.pieceRadius + 0.4;
  const around = [
    ...Array.from({ length: 6 }, (_, i) => ({ far: gap, turn: i / 6 })),
    ...Array.from({ length: 12 }, (_, i) => ({ far: i % 2 ? gap * 2 : gap * Math.sqrt(3), turn: (i + 1) / 12 })),
  ];
  let [white, black] = [1, 10];
  return [
    { id: 0, x: MIDDLE, y: MIDDLE },
    ...around.map(({ far, turn }, i) => {
      const angle = turn * 2 * Math.PI;
      return { id: i % 2 ? black++ : white++, x: MIDDLE + Math.sin(angle) * far, y: MIDDLE - Math.cos(angle) * far };
    }),
  ];
})();

export const STRIKER = -1;
export const QUEEN = 0;
export type SlideEvent = { what: "sink"; id: number } & Spot;
interface Sliding extends Piece, Moving {
  r: number;
  weight: number;
}
export interface Slide {
  pieces: Sliding[];
  sunk: number[];
  steps: number;
  moving: boolean;
  events: SlideEvent[];
}

/** Starts a shot: `angle` in radians, clockwise from the right, and `power` from 0 to 1. */
export function shoot(pieces: readonly Piece[], from: Spot, angle: number, power: number): Slide {
  const speed = C.fullSpeed * Math.min(1, Math.max(0, power));
  return {
    pieces: [
      { id: STRIKER, ...from, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: C.strikerRadius, weight: C.strikerWeight },
      ...pieces.map((p) => ({ ...p, vx: 0, vy: 0, r: C.pieceRadius, weight: 1 })),
    ],
    sunk: [],
    steps: 0,
    moving: true,
    events: [],
  };
}

/** One STEP later. Changes `slide`: a shot is hundreds of steps. */
export function step(slide: Slide): void {
  slide.steps++;
  slide.events = [];
  const { pieces } = slide;
  for (const p of pieces) {
    if (p.vx === 0 && p.vy === 0) continue;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    const far = FRAME - p.r;
    if (p.x < MIDDLE - far) bounce(p, 1, 0, MIDDLE - far - p.x, C.bounce.frame);
    if (p.x > MIDDLE + far) bounce(p, -1, 0, p.x - MIDDLE - far, C.bounce.frame);
    if (p.y < MIDDLE - far) bounce(p, 0, 1, MIDDLE - far - p.y, C.bounce.frame);
    if (p.y > MIDDLE + far) bounce(p, 0, -1, p.y - MIDDLE - far, C.bounce.frame);
    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    const slower = Math.max(0, speed - (C.slow + C.drag * speed) * STEP);
    const share = slower < STILL ? 0 : slower / speed;
    p.vx *= share;
    p.vy *= share;
  }
  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i]!;
    for (let j = i + 1; j < pieces.length; j++) {
      const b = pieces[j]!;
      const reach = a.r + b.r;
      if (Math.abs(a.x - b.x) < reach && Math.abs(a.y - b.y) < reach) bump(a, b, reach, C.bounce.piece, a.weight, b.weight);
    }
  }
  slide.pieces = pieces.filter((p) => {
    const pocket = POCKETS.find((k) => (k.x - p.x) ** 2 + (k.y - p.y) ** 2 < C.pocketRadius ** 2);
    if (!pocket) return true;
    slide.sunk.push(p.id);
    slide.events.push({ what: "sink", id: p.id, x: pocket.x, y: pocket.y });
    return false;
  });
  slide.moving = slide.steps * STEP < C.rollSeconds && slide.pieces.some((p) => p.vx !== 0 || p.vy !== 0);
}

/** The whole shot at once: what's left on the board (rounded, so it's short to send), what was sunk, and how long it takes. */
export function slideOut(pieces: readonly Piece[], from: Spot, angle: number, power: number): { pieces: Piece[]; sunk: number[]; seconds: number } {
  const slide = shoot(pieces, from, angle, power);
  while (slide.moving) step(slide);
  const short = (n: number) => Math.round(n * 100) / 100;
  return { pieces: slide.pieces.filter((p) => p.id !== STRIKER).map((p) => ({ id: p.id, x: short(p.x), y: short(p.y) })), sunk: slide.sunk, seconds: slide.steps * STEP };
}

/** CARROM-6: the free place on the line nearest to `along`; the striker can't stand on a piece. */
export function freeAlong(pieces: readonly Piece[], side: number, along: number): number {
  const reach = (C.pieceRadius + C.strikerRadius) ** 2;
  const free = (at: number) => {
    const s = strikerAt(side, at);
    return pieces.every((p) => (p.x - s.x) ** 2 + (p.y - s.y) ** 2 >= reach);
  };
  const want = Math.min(1, Math.max(-1, along));
  for (let i = 0; i <= 200; i++) {
    for (const at of [want + i / 100, want - i / 100]) if (Math.abs(at) <= 1 && free(at)) return at;
  }
  return want;
}

/** CARROM-8: back on the board, as near the middle as there's room. */
export function putBack(pieces: readonly Piece[], ids: readonly number[]): Piece[] {
  const now = [...pieces];
  for (const id of ids) {
    for (let i = 0; ; i++) {
      // Around and around, a little further out each time.
      const far = Math.sqrt(i) * 3;
      const angle = i * 2.4;
      const at = { x: Math.round((MIDDLE + Math.cos(angle) * far) * 100) / 100, y: Math.round((MIDDLE + Math.sin(angle) * far) * 100) / 100 };
      if (now.some((p) => (p.x - at.x) ** 2 + (p.y - at.y) ** 2 < (2 * C.pieceRadius) ** 2)) continue;
      now.push({ id, ...at });
      break;
    }
  }
  return now;
}
