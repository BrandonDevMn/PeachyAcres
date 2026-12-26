import { balance } from "@shared/balance";
import { type Course, FENCE, HEIGHT, type Hazard, type Spot, WIDTH } from "./courses";
import { HAZARD_SHAPES, TALL } from "./shapes";

// How balls roll, docs/design/golf.md (GOLF-6, GOLF-10 to GOLF-13): pure functions, in steps this short whatever the screen's speed.

const G = balance.golf;
export const STEP = 1 / 120;
const R = G.ballRadius;
/** Slower than this a ball stops. */
const STILL = 4;

export interface Ball extends Spot {
  in: boolean;
}
/** Where every ball is, by whose it is, and which of the course's things are broken. */
export interface Lie {
  balls: Readonly<Record<string, Ball>>;
  broken: readonly number[];
}
export type RollEvent = { what: "bounce" | "smash" | "splash" | "sink"; x: number; y: number; thing?: number };
interface Rolling extends Ball {
  who: string;
  vx: number;
  vy: number;
  /** Where it was before the shot: the pond sends it back there. */
  from: Spot;
}
/** A shot under way. */
export interface Roll {
  course: Course;
  balls: Rolling[];
  broken: number[];
  steps: number;
  moving: boolean;
  /** What the last step did. */
  events: RollEvent[];
}

/** GOLF-12: is this spot on the hazard as it's drawn? */
export function onHazard(what: Hazard, at: Spot & { w: number }, spot: Spot): boolean {
  const dx = spot.x - at.x;
  const dy = spot.y - at.y;
  const far = Math.sqrt(dx * dx + dy * dy) / at.w;
  if (far > 0.6) return false;
  const shape = HAZARD_SHAPES[what];
  const ray = (((Math.atan2(dy, dx) / (2 * Math.PI)) * shape.length + shape.length) % shape.length) as number;
  const before = Math.floor(ray);
  const share = ray - before;
  return far <= shape[before % shape.length]! * (1 - share) + shape[(before + 1) % shape.length]! * share;
}
export const hazardAt = (course: Course, spot: Spot): Hazard | null => course.hazards.find((h) => onHazard(h.what, h, spot))?.what ?? null;
export const heightOf = (what: keyof typeof TALL): number => TALL[what];

/** Starts a shot by `who`: `angle` in radians, clockwise from the right, and `power` from 0 to 1. */
export function shoot(course: Course, lie: Lie, who: string, angle: number, power: number): Roll {
  const balls = Object.entries(lie.balls).map(([id, b]) => ({ ...b, who: id, vx: 0, vy: 0, from: { x: b.x, y: b.y } }));
  const mine = balls.find((b) => b.who === who);
  if (mine) {
    const speed = G.fullSpeed * Math.min(1, Math.max(0, power));
    mine.vx = Math.cos(angle) * speed;
    mine.vy = Math.sin(angle) * speed;
  }
  return { course, balls, broken: [...lie.broken], steps: 0, moving: true, events: [] };
}

/** Pushes a ball out of something round or flat, `depth` along (nx, ny), and turns it around with `keep` of its speed into it. */
function bounce(b: Rolling, nx: number, ny: number, depth: number, keep: number): boolean {
  b.x += nx * depth;
  b.y += ny * depth;
  const into = b.vx * nx + b.vy * ny;
  if (into >= 0) return false;
  b.vx -= (1 + keep) * into * nx;
  b.vy -= (1 + keep) * into * ny;
  return into < -30;
}

function hitFence(b: Rolling, [x1, y1, x2, y2]: readonly [number, number, number, number]): boolean {
  const lx = x2 - x1;
  const ly = y2 - y1;
  const along = Math.min(1, Math.max(0, ((b.x - x1) * lx + (b.y - y1) * ly) / (lx * lx + ly * ly)));
  const dx = b.x - (x1 + lx * along);
  const dy = b.y - (y1 + ly * along);
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d >= R + FENCE || d === 0) return false;
  return bounce(b, dx / d, dy / d, R + FENCE - d, G.bounce.fence);
}

/** One STEP later. Changes `roll`: a shot is hundreds of steps. */
export function step(roll: Roll): void {
  const { course } = roll;
  roll.steps++;
  roll.events = [];
  const say = (what: RollEvent["what"], b: Spot, thing?: number) => roll.events.push({ what, x: b.x, y: b.y, ...(thing !== undefined && { thing }) });
  const low = FENCE * 2 + R;
  for (const b of roll.balls) {
    if (b.in || (b.vx === 0 && b.vy === 0)) continue;
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    let hit = false;
    if (b.x < low) hit = bounce(b, 1, 0, low - b.x, G.bounce.fence) || hit;
    if (b.x > WIDTH - low) hit = bounce(b, -1, 0, b.x - (WIDTH - low), G.bounce.fence) || hit;
    if (b.y < low) hit = bounce(b, 0, 1, low - b.y, G.bounce.fence) || hit;
    if (b.y > HEIGHT - low) hit = bounce(b, 0, -1, b.y - (HEIGHT - low), G.bounce.fence) || hit;
    for (const fence of course.fences) hit = hitFence(b, fence) || hit;
    for (const block of course.blocks) {
      const dx = b.x - block.x;
      const dy = b.y - block.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < R + block.r && d > 0) hit = bounce(b, dx / d, dy / d, R + block.r - d, G.bounce[block.what]) || hit;
    }
    if (hit) say("bounce", b);
    for (let i = 0; i < course.things.length; i++) {
      const t = course.things[i]!;
      if (roll.broken.includes(i) || (b.x - t.x) ** 2 + (b.y - t.y) ** 2 >= (R + t.r) ** 2) continue;
      roll.broken.push(i);
      b.vx *= G.bounce.smash;
      b.vy *= G.bounce.smash;
      say("smash", t, i);
    }
    const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    // GOLF-6: over the hole, and slow enough to drop.
    if (speed < G.sinkSpeed && (b.x - course.hole.x) ** 2 + (b.y - course.hole.y) ** 2 < G.holeRadius ** 2) {
      Object.assign(b, { x: course.hole.x, y: course.hole.y, vx: 0, vy: 0, in: true });
      say("sink", b);
      continue;
    }
    const on = hazardAt(course, b);
    if (on === "pond") {
      say("splash", b);
      Object.assign(b, { ...b.from, vx: 0, vy: 0 });
      continue;
    }
    const ground = G[on ?? "grass"];
    const slower = Math.max(0, speed - (ground.slow + ground.drag * speed) * STEP);
    const share = slower < STILL ? 0 : slower / speed;
    b.vx *= share;
    b.vy *= share;
  }
  // GOLF-6: balls bump each other.
  for (let i = 0; i < roll.balls.length; i++) {
    const a = roll.balls[i]!;
    if (a.in) continue;
    for (let j = i + 1; j < roll.balls.length; j++) {
      const b = roll.balls[j]!;
      if (b.in || (a.vx === 0 && a.vy === 0 && b.vx === 0 && b.vy === 0)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= 2 * R || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      const apart = (2 * R - d) / 2;
      a.x -= nx * apart;
      a.y -= ny * apart;
      b.x += nx * apart;
      b.y += ny * apart;
      const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (into <= 0) continue;
      const push = ((1 + G.bounce.ball) / 2) * into;
      a.vx -= push * nx;
      a.vy -= push * ny;
      b.vx += push * nx;
      b.vy += push * ny;
      say("bounce", { x: a.x + nx * R, y: a.y + ny * R });
    }
  }
  roll.moving = roll.steps * STEP < G.rollSeconds && roll.balls.some((b) => !b.in && (b.vx !== 0 || b.vy !== 0));
}

/** How a shot leaves everything. Rounded, so it's short to send. */
export const lieOf = (roll: Roll): Lie => ({
  balls: Object.fromEntries(roll.balls.map((b) => [b.who, { x: Math.round(b.x * 100) / 100, y: Math.round(b.y * 100) / 100, in: b.in }])),
  broken: [...roll.broken],
});

/** The whole shot at once: how it ends, and how long it rolls. */
export function rollOut(course: Course, lie: Lie, who: string, angle: number, power: number): { end: Lie; seconds: number; splashed: boolean } {
  const roll = shoot(course, lie, who, angle, power);
  let splashed = false;
  while (roll.moving) {
    step(roll);
    splashed ||= roll.events.some((e) => e.what === "splash");
  }
  return { end: lieOf(roll), seconds: roll.steps * STEP, splashed };
}
