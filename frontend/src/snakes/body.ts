import { balance } from "@shared/balance";
import type { At } from "../rooms/game";

// One snake's body, docs/design/garden-snakes.md: where its head is, and dots along the way it came. The dots are numbered, so phones can
// tell each other only the newest ones.

const S = balance.snakes;
/** SNAKE-8: moving is worked out in steps of this many seconds. */
export const STEP = 1 / 60;
/** Between two dots. */
export const DOT = 8;
/** How many of the newest dots go with each message: what a few lost ones would have said. */
const SAID = 8;
/** More dots missing than this is no snake that moved. */
const FAR = 400;
/** Kept behind the tail, for a phone that shows it a little late. */
const SPARE = 160;

export interface Point {
  x: number;
  y: number;
}
export const radiusOf = (len: number): number => S.radius * (1 + (S.thickest - 1) * Math.min(1, Math.max(0, len - S.startLength) / S.thickAt));
/** How long a snake is on the field. */
export const reachOf = (len: number): number => S.bodyStart + S.bodyPer * len;
/** The short way round from one direction to another. */
export const turnTo = (from: number, to: number): number => {
  const d = (to - from) % (2 * Math.PI);
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d;
};
const tenth = (n: number) => Math.round(n * 10) / 10;

export class Body {
  /** Oldest first. */
  dots: Point[] = [];
  /** The newest dot's number. */
  last = 0;
  fast = false;

  constructor(public x: number, public y: number, public angle: number, len: number) {
    const n = Math.ceil(reachOf(len) / DOT);
    for (let i = n; i >= 0; i--) this.dots.push({ x: x - Math.cos(angle) * i * DOT, y: y - Math.sin(angle) * i * DOT });
    this.last = n;
  }

  private get newest(): Point {
    return this.dots[this.dots.length - 1]!;
  }
  /** How far the head has come, along its way. */
  get along(): number {
    return this.last * DOT + Math.hypot(this.x - this.newest.x, this.y - this.newest.y);
  }

  /** SNAKE-5, SNAKE-6: one step. `want` is a direction, or null for straight on. */
  step(want: number | null, fast: boolean): void {
    this.fast = fast;
    if (want !== null) {
      const most = ((S.turn * Math.PI) / 180) * STEP;
      this.angle = turnTo(0, this.angle + Math.max(-most, Math.min(most, turnTo(this.angle, want))));
    }
    const way = S.speed * (fast ? S.boost : 1) * STEP;
    this.x += Math.cos(this.angle) * way;
    this.y += Math.sin(this.angle) * way;
    const { newest } = this;
    const d = Math.hypot(this.x - newest.x, this.y - newest.y);
    if (d < DOT) return;
    this.dots.push({ x: newest.x + ((this.x - newest.x) * DOT) / d, y: newest.y + ((this.y - newest.y) * DOT) / d });
    this.last++;
  }

  /** The place on its way that far along; the ends when it's beyond them. */
  at(along: number): Point {
    const first = this.last - this.dots.length + 1;
    const n = along / DOT - first;
    if (n <= 0) return this.dots[0]!;
    const i = Math.floor(n);
    const a = this.dots[i];
    if (!a) return this;
    const b = this.dots[i + 1];
    if (b) return { x: a.x + (b.x - a.x) * (n - i), y: a.y + (b.y - a.y) * (n - i) };
    const d = Math.hypot(this.x - a.x, this.y - a.y);
    const share = d ? Math.min(1, ((n - i) * DOT) / d) : 1;
    return { x: a.x + (this.x - a.x) * share, y: a.y + (this.y - a.y) * share };
  }

  /** Forgets what lies behind the tail. */
  trim(len: number): void {
    const more = this.dots.length - Math.ceil((reachOf(len) + SPARE) / DOT) - 1;
    if (more > 0) this.dots.splice(0, more);
  }

  packed(life: number, dots = SAID): number[] {
    return [life, this.fast ? 1 : 0, this.last, tenth(this.x), tenth(this.y), Math.round(this.angle * 100) / 100, ...this.dots.slice(-dots).flatMap((d) => [tenth(d.x), tenth(d.y)])];
  }

  /** On to where another phone says it is. Older words than the last ones are nothing. Answers how many dots are new, or null. */
  take(at: At): number | null {
    const [, fast, last, x, y, angle, ...rest] = at as number[] & { 0: number; 1: number; 2: number; 3: number; 4: number; 5: number };
    const said = rest.length / 2;
    const newest = { x: rest[said * 2 - 2]!, y: rest[said * 2 - 1]! };
    if (last > this.last + FAR || last * DOT + Math.hypot(x - newest.x, y - newest.y) <= this.along) return null;
    const before = this.last;
    for (let i = 0; i < said; i++) {
      const n = last - said + 1 + i;
      if (n <= this.last) continue;
      const to = { x: rest[i * 2]!, y: rest[i * 2 + 1]! };
      const from = this.newest;
      const missing = n - this.last;
      for (let k = 1; k <= missing; k++) this.dots.push({ x: from.x + ((to.x - from.x) * k) / missing, y: from.y + ((to.y - from.y) * k) / missing });
      this.last = n;
    }
    Object.assign(this, { x, y, angle, fast: fast === 1 });
    return this.last - before;
  }

  /** A whole body, as `packed` with every dot said. */
  static from(at: At): Body {
    const [, fast, last, x, y, angle, ...rest] = at as number[] & { 0: number; 1: number; 2: number; 3: number; 4: number; 5: number };
    const body = new Body(x, y, angle, 0);
    return Object.assign(body, { fast: fast === 1, last, dots: Array.from({ length: rest.length / 2 }, (_, i) => ({ x: rest[i * 2]!, y: rest[i * 2 + 1]! })) });
  }
}

/** Whether that can be somewhere at all: it comes from another phone. */
export const isAt = (at: unknown): at is At => Array.isArray(at) && at.length >= 8 && at.length % 2 === 0 && at.length <= 6 + 2 * SAID && at.every((n) => typeof n === "number" && Math.abs(n) < 1e7);
