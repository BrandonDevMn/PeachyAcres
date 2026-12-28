import { balance } from "@shared/balance";

// The orchard loop, docs/design/peachy-cart.md: a line of points around it. Everything else about the track comes from that line.

/** The track's ground is this wide and tall, in its own units. */
export const SIZE = 1024;
export const ROAD = 78;
/** CART-12: a lap is driven in this many parts, in order. */
export const PARTS = 8;
const SPACING = 6;
const CORNERS: readonly (readonly [number, number])[] = [[170, 540], [180, 270], [330, 130], [540, 170], [680, 310], [860, 330], [910, 530], [810, 730], [630, 750], [520, 890], [310, 890], [190, 750]];

export interface Point {
  x: number;
  y: number;
}

/** The middle of the road, a point every few units, starting at the finish line. */
export const LINE: readonly Point[] = (() => {
  const n = CORNERS.length;
  const fine: Point[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => CORNERS[(i + k + n) % n]!) as [Corner, Corner, Corner, Corner];
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      const on = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      fine.push({ x: on(0), y: on(1) });
    }
  }
  const line: Point[] = [];
  let gone = 0;
  let last = fine[0]!;
  for (const p of [...fine, fine[0]!]) {
    gone += Math.hypot(p.x - last.x, p.y - last.y);
    if (gone >= line.length * SPACING) line.push(p);
    last = p;
  }
  while (line.length % PARTS) line.pop();
  return line;
})();
type Corner = readonly [number, number];

export const LAP = LINE.length;
export const PART = LAP / PARTS;
/** How far a race is, counted in points of the line. */
export const RACE = balance.cart.laps * LAP;
export const pointAt = (i: number): Point => LINE[((i % LAP) + LAP) % LAP]!;
/** Which way the road goes there. */
export function headingAt(i: number): number {
  const a = pointAt(i - 1);
  const b = pointAt(i + 1);
  return Math.atan2(b.y - a.y, b.x - a.x);
}
/** The point of the line nearest to a place, and how far off that is. */
export function nearest(x: number, y: number): { i: number; away: number } {
  let i = 0;
  let best = Infinity;
  for (let k = 0; k < LAP; k++) {
    const p = LINE[k]!;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < best) {
      best = d;
      i = k;
    }
  }
  return { i, away: Math.sqrt(best) };
}

/** Always the same numbers, so every phone has the same trees. */
export function steady(seed: number): () => number {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

/** Peach trees along both sides, never on or right at the road. */
export const TREES: readonly Point[] = (() => {
  const random = steady(7);
  const trees: Point[] = [];
  for (let i = 6; i < LAP; i += 11) {
    for (const side of [-1, 1]) {
      const p = pointAt(i);
      const a = headingAt(i) + (side * Math.PI) / 2;
      const d = ROAD / 2 + 30 + random() * 34;
      const tree = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
      if (nearest(tree.x, tree.y).away > ROAD / 2 + 22 && trees.every((t) => Math.hypot(t.x - tree.x, t.y - tree.y) > 30)) trees.push(tree);
    }
  }
  return trees;
})();

/** CART-4: a place on the grid, two abreast behind the line. */
export function gridAt(place: number): Point & { heading: number } {
  const i = -4 - (place >> 1) * 4;
  const p = pointAt(i);
  const heading = headingAt(i);
  const off = place & 1 ? 15 : -15;
  return { x: p.x - Math.sin(heading) * off, y: p.y + Math.cos(heading) * off, heading };
}
