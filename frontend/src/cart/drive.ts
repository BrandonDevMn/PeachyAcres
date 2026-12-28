import { balance } from "@shared/balance";
import type { At } from "../rooms/game";
import { LAP, PART, PARTS, RACE, ROAD, SIZE, TREES, gridAt, headingAt, nearest, pointAt } from "./track";

// How a cart drives, docs/design/peachy-cart.md (CART-8 to CART-14): in steps of the same length on every phone (CART-13).

const C = balance.cart;
export const STEP = 1 / 60;

/** How far apart villagers like to drive. More, and the inside of the loop would matter more than how good they are (CART-14). */
const LANE = 3.5;

export interface Cart {
  seat: string;
  x: number;
  y: number;
  heading: number;
  speed: number;
  /** How far the wheel is turned, -1 to 1. */
  wheel: number;
  /** What a bump still pushes it. */
  pushX: number;
  pushY: number;
  onRoad: boolean;
  /** Parts of the track driven, in order: -1 before the line is first crossed. */
  parts: number;
  /** How far along it is, in points of the line. */
  far: number;
  /** The nearest point of the line. */
  near: number;
  /** Seconds on a part it can't count. */
  skipped: number;
  backward: boolean;
  /** A villager's own side of the road, and share of full speed. */
  lane: number;
  pace: number;
}
export interface Wheel {
  steer: number;
  gas: boolean;
  brake: boolean;
}

const clamp = (n: number, low: number, high: number) => (n < low ? low : n > high ? high : n);
/** An angle as the shorter way round. */
export function turnTo(angle: number): number {
  const a = angle % (Math.PI * 2);
  return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a;
}

export function cartOn(place: number, seat: string, pace = 1): Cart {
  const { x, y, heading } = gridAt(place);
  const cart = { seat, x, y, heading, speed: 0, wheel: 0, pushX: 0, pushY: 0, onRoad: true, parts: -1, far: -PART, near: 0, skipped: 0, backward: false, lane: (((place * 3) % 5) - 2) * LANE, pace };
  return track(cart), cart;
}

/** CART-12: which part it's on, and whether that one counts now. */
function track(c: Cart, seconds = 0): void {
  const { i, away } = nearest(c.x, c.y);
  c.near = i;
  c.onRoad = away < ROAD / 2;
  const on = Math.floor(i / PART);
  const part = () => ((c.parts % PARTS) + PARTS) % PARTS;
  if (on === (part() + 1) % PARTS && c.onRoad) c.parts++;
  c.far = c.parts * PART + (on === part() ? i - on * PART : 0);
  c.skipped = c.onRoad && on !== part() && on !== (part() + PARTS - 1) % PARTS && on !== (part() + 1) % PARTS ? c.skipped + seconds : 0;
  c.backward = c.speed > 15 && Math.cos(c.heading - headingAt(i)) < -0.4;
}
export const finished = (c: Cart): boolean => c.far >= RACE;
/** 1 to the last, for the player to read. */
export const lapOf = (c: Pick<Cart, "far">): number => clamp(Math.floor(c.far / LAP) + 1, 1, C.laps);

/** CART-8, CART-9: one step. */
export function drive(c: Cart, { steer, gas, brake }: Wheel): void {
  const top = C.topSpeed * c.pace * (c.onRoad ? 1 : C.grass);
  if (gas) c.speed += (c.speed < top ? (top - c.speed + 14) * C.gas : (top - c.speed) * 2.6) * STEP;
  else c.speed -= c.speed * (c.onRoad ? 0.7 : 2) * STEP;
  if (brake) c.speed = Math.max(gas ? 0 : -C.backSpeed, c.speed - C.brake * STEP);
  else if (!gas && c.speed < 0) c.speed = Math.min(0, c.speed + 80 * STEP);
  c.wheel += (steer - c.wheel) * 9 * STEP;
  c.heading = turnTo(c.heading + c.wheel * C.steer * clamp(c.speed / 38, -0.7, 1) * STEP);
  c.speed -= Math.abs(c.wheel) * c.speed * 0.09 * STEP;
  c.x = clamp(c.x + (Math.cos(c.heading) * c.speed + c.pushX) * STEP, 8, SIZE - 8);
  c.y = clamp(c.y + (Math.sin(c.heading) * c.speed + c.pushY) * STEP, 8, SIZE - 8);
  c.pushX -= c.pushX * 5 * STEP;
  c.pushY -= c.pushY * 5 * STEP;
  for (const t of TREES) {
    const dx = c.x - t.x;
    const dy = c.y - t.y;
    const d = Math.hypot(dx, dy);
    if (d >= C.treeReach || d === 0) continue;
    c.x = t.x + (dx / d) * C.treeReach;
    c.y = t.y + (dy / d) * C.treeReach;
    c.speed *= 0.9;
  }
  track(c, STEP);
}

/** What a bump needs to know of a cart. */
export type Body = Pick<Cart, "x" | "y" | "heading" | "speed" | "pushX" | "pushY">;
/** CART-10, CART-11: two carts apart again, each with a push. Only the ones this phone drives move. */
export function bump(a: Body, b: Body, aMoves = true, bMoves = true): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d >= C.reach || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  const apart = (C.reach - d) / 2;
  const into = (Math.cos(a.heading) * a.speed + a.pushX - Math.cos(b.heading) * b.speed - b.pushX) * nx + (Math.sin(a.heading) * a.speed + a.pushY - Math.sin(b.heading) * b.speed - b.pushY) * ny;
  const push = Math.max(0, into) * 0.6;
  for (const [c, way, moves] of [[a, -1, aMoves], [b, 1, bMoves]] as const) {
    if (!moves) continue;
    c.x += nx * apart * way;
    c.y += ny * apart * way;
    c.pushX += nx * push * way;
    c.pushY += ny * push * way;
    if (into > 0) c.speed *= C.bump;
  }
}

/** CART-14: a villager looks down the road and steers there. A cart that has finished is driven like this too. */
export function look(c: Cart, clock: number, others: readonly Pick<Cart, "x" | "y" | "speed">[] = []): Wheel {
  const p = pointAt(c.near + 9 + (Math.max(0, c.speed) >> 4));
  const a = headingAt(c.near + 12);
  let lane = c.lane + Math.sin(clock * 0.5 + c.lane) * 5;
  // Around whoever is right in front, on the side with more room.
  const cos = Math.cos(c.heading);
  const sin = Math.sin(c.heading);
  let closest = 45;
  for (const o of others) {
    const ahead = (o.x - c.x) * cos + (o.y - c.y) * sin;
    const beside = (o.y - c.y) * cos - (o.x - c.x) * sin;
    if (ahead <= 2 || ahead >= closest || Math.abs(beside) > 13) continue;
    closest = ahead;
    const q = pointAt(c.near);
    const way = headingAt(c.near);
    const mine = (c.y - q.y) * Math.cos(way) - (c.x - q.x) * Math.sin(way);
    const side = Math.abs(mine) > 14 ? -Math.sign(mine) : beside > 0 ? -1 : 1;
    lane = clamp(mine + beside + side * 16, -ROAD / 2 + 8, ROAD / 2 - 8);
  }
  const off = turnTo(Math.atan2(p.y + Math.cos(a) * lane - c.y, p.x - Math.sin(a) * lane - c.x) - c.heading);
  return { steer: clamp(off * 3, -1, 1), gas: true, brake: false };
}

/** CART-6: when a villager would have finished, driving on alone. */
export function restOf(c: Cart, clock: number): number {
  let t = clock;
  while (!finished(c) && t < clock + C.raceSeconds) {
    drive(c, look(c, t));
    t += STEP;
  }
  return t;
}

const round = (n: number, by: number) => Math.round(n * by) / by;
/** ROOM-28: a cart in a few numbers, with the race's clock. */
export const packed = (c: Cart, clock: number): At => [round(c.x, 10), round(c.y, 10), round(c.heading, 1000), round(c.speed, 10), round(c.wheel, 100), c.parts, Math.round(c.far), round(clock, 100)];
export const isAt = (at: unknown): at is At => Array.isArray(at) && at.length === 8 && at.every((n) => typeof n === "number" && Number.isFinite(n));
/** The part of it others need. */
export function unpacked(at: At): { x: number; y: number; heading: number; speed: number; wheel: number; parts: number; far: number; clock: number } {
  const [x, y, heading, speed, wheel, parts, far, clock] = at as [number, number, number, number, number, number, number, number];
  return { x, y, heading, speed, wheel, parts, far, clock };
}
/** Puts a cart back where it was last heard to be, standing still. */
export function backAt(c: Cart, at: At): void {
  const { x, y, heading, parts } = unpacked(at);
  Object.assign(c, { x, y, heading, parts, speed: 0, wheel: 0, pushX: 0, pushY: 0 });
  track(c);
}
