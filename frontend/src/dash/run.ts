import { balance } from "@shared/balance";
import type { At } from "../rooms/game";
import { type Box, CRATE, GOAL, LEVEL, START, seenAt, soft } from "./level";

// How a runner moves, docs/design/peachy-dash.md (DASH-8 to DASH-16): in steps of the same length on every phone.

const W = balance.dash;
export const STEP = 1 / 60;
export const WIDE = 16;
export const HIGH = 26;
/** Below this is a pit. */
const PIT = -110;

export interface Pad {
  left: boolean;
  right: boolean;
  jump: boolean;
  pound: boolean;
}
export const IDLE: Pad = { left: false, right: false, jump: false, pound: false };

export interface Runner {
  /** The middle of the feet. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  left: boolean;
  onGround: boolean;
  /** Since it stood somewhere, and since A was pressed. */
  air: number;
  asked: number;
  jumping: boolean;
  /** 0: no pound. Above: waiting in the air. Below: on the way down. */
  pound: number;
  stopped: number;
  /** Seconds left of being hurt, and of being safe. */
  hurt: number;
  safe: number;
  /** How many checkpoints it has reached. */
  flags: number;
  /** Its own beetles and crows squashed, and crates broken, by number: nobody else's (DASH-3). */
  squashed: readonly number[];
  broken: readonly number[];
  before: Pad;
  /** Share of full speed. */
  pace: number;
}
export const runnerAt = (flags = 0, pace = 1): Runner => {
  const at = flags ? LEVEL.checkpoints[flags - 1]! : { x: START, y: 0 };
  return { x: at.x, y: at.y, vx: 0, vy: 0, left: false, onGround: true, air: 0, asked: 9, jumping: false, pound: 0, stopped: 0, hurt: 0, safe: 0, flags, squashed: [], broken: [], before: IDLE, pace };
};
export const finished = (r: Runner): boolean => r.x >= GOAL;

/** What's near a place, so a step looks at a few things and not the whole level. */
const SPAN = 120;
const near = <T,>(all: readonly T[], from: (t: T) => number, to: (t: T) => number) => {
  const buckets: { t: T; i: number }[][] = [];
  all.forEach((t, i) => {
    for (let b = Math.max(0, Math.floor((from(t) - 40) / SPAN) + 3); b <= Math.floor((to(t) + 40) / SPAN) + 3; b++) (buckets[b] ??= []).push({ t, i });
  });
  const none: { t: T; i: number }[] = [];
  return (x: number) => buckets[Math.floor(x / SPAN) + 3] ?? none;
};
const solidsNear = near(LEVEL.solids, (s) => s.x, (s) => s.x + s.w);
const cratesNear = near(LEVEL.crates, (c) => c.x, (c) => c.x + c.w);
const planksNear = near(LEVEL.platforms, (p) => p.x, (p) => p.x + p.w);
const dangersNear = near(LEVEL.dangers, (d) => ("from" in d ? ("to" in d ? Math.min(d.from, d.to) : 0) : d.x - 90), (d) => ("from" in d ? Math.max(d.from, d.to) : d.x + 90));

const meets = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const crateBox = (c: { x: number; y: number }): Box => ({ x: c.x, y: c.y - CRATE, w: CRATE, h: CRATE });
const body = (r: Runner): Box => ({ x: r.x - WIDE / 2, y: r.y, w: WIDE, h: HIGH });

/** Hurt, or in a pit: back to the last checkpoint soon. */
function hurt(r: Runner, seconds: number = W.hurtSeconds): void {
  r.hurt = seconds;
  r.vy = 240;
  r.vx = 0;
  r.pound = 0;
}

/** One step, at that time of the race. */
export function run(r: Runner, pad: Pad, clock: number): void {
  const pressed = pad.jump && !r.before.jump;
  const pounded = pad.pound && !r.before.pound;
  r.before = pad;
  if (r.hurt > 0) {
    r.hurt -= STEP;
    r.vy -= W.gravity * STEP;
    r.y += r.vy * STEP;
    // DASH-14: everything of its own is back as it was.
    if (r.hurt <= 0) Object.assign(r, runnerAt(r.flags, r.pace), { safe: W.safeSeconds, before: pad });
    return;
  }
  r.safe = Math.max(0, r.safe - STEP);
  r.stopped = Math.max(0, r.stopped - STEP);
  r.asked = pressed ? 0 : r.asked + STEP;
  const boxes: Box[] = [];
  for (const { t } of solidsNear(r.x)) boxes.push(t);
  const crates = cratesNear(r.x).filter(({ i }) => !r.broken.includes(i));
  for (const { t } of crates) boxes.push(crateBox(t));

  // DASH-8: along.
  const way = r.stopped > 0 || r.pound !== 0 ? 0 : Number(pad.right) - Number(pad.left);
  const top = W.topSpeed * r.pace;
  if (way) {
    r.left = way < 0;
    const along = r.vx * way;
    if (along < 0) r.vx += way * W.stop * STEP;
    else r.vx = way * Math.min(top, along + (along < W.walkSpeed ? W.quick : W.slow) * STEP);
  } else {
    const less = (r.onGround ? W.stop : W.stop / 4) * STEP;
    r.vx = Math.abs(r.vx) < less ? 0 : r.vx - Math.sign(r.vx) * less;
  }
  if (r.pound !== 0) r.vx = 0;
  r.x = Math.max(8 + START - 100, Math.min(LEVEL.end - 20, r.x + r.vx * STEP));
  for (const b of boxes) {
    if (!meets(body(r), b)) continue;
    // A lip this low is stepped onto, not run into.
    if (r.onGround && b.y + b.h - r.y <= 3) continue;
    r.x = r.x < b.x + b.w / 2 ? b.x - WIDE / 2 : b.x + b.w + WIDE / 2;
    r.vx = 0;
  }

  // DASH-9: up.
  if (r.asked <= W.early && r.air <= W.late && r.pound === 0 && r.stopped <= 0) {
    r.vy = W.jump;
    r.jumping = true;
    r.onGround = false;
    r.air = 9;
    r.asked = 9;
  }
  if (r.jumping && !pad.jump && r.vy > W.cut) r.vy = W.cut;
  if (r.vy <= 0) r.jumping = false;
  // DASH-10: the pound.
  if (pounded && !r.onGround && r.pound === 0) {
    r.pound = W.poundWait;
    r.vy = 0;
  }
  if (r.pound > 0) {
    r.pound -= STEP;
    r.vy = 0;
    if (r.pound <= 0) r.pound = -1;
  }
  if (r.pound < 0) r.vy = -W.poundSpeed;
  else if (r.pound === 0) r.vy = Math.max(-W.poundSpeed, r.vy - W.gravity * STEP);
  const was = r.y;
  r.y += r.vy * STEP;
  r.onGround = false;
  if (r.vy > 0) {
    for (const b of boxes) {
      if (!meets(body(r), b)) continue;
      r.y = b.y - HIGH;
      r.vy = 0;
      r.jumping = false;
    }
  } else {
    if (r.pound < 0) {
      // Through crates, one after another.
      for (const { t, i } of crates) if (meets(body(r), crateBox(t))) r.broken = [...r.broken, i];
    }
    let floor = -Infinity;
    const under = (x: number, w: number, y: number) => {
      if (r.x + WIDE / 2 > x && r.x - WIDE / 2 < x + w && was >= y - 3 && r.y <= y) floor = Math.max(floor, y);
    };
    for (const { t } of solidsNear(r.x)) under(t.x, t.w, t.y + t.h);
    for (const { t, i } of crates) if (!r.broken.includes(i)) under(t.x, t.w, t.y);
    for (const { t } of planksNear(r.x)) under(t.x, t.w, t.y);
    if (floor > -Infinity) {
      r.y = floor;
      r.vy = 0;
      r.onGround = true;
      if (r.pound < 0) r.stopped = W.poundStop;
      r.pound = 0;
    }
  }
  r.air = r.onGround ? 0 : r.air + STEP;

  if (r.y < PIT) return hurt(r, W.hurtSeconds / 2);
  const flag = LEVEL.checkpoints[r.flags];
  if (flag && r.x >= flag.x) r.flags++;
  if (finished(r)) return;
  touch(r, pad, clock, was);
}

/** DASH-11, DASH-13. */
function touch(r: Runner, pad: Pad, clock: number, was: number): void {
  const me = { x: r.x - WIDE / 2 + 2, y: r.y, w: WIDE - 4, h: HIGH - 3 };
  for (const { t, i } of dangersNear(r.x)) {
    if (r.squashed.includes(i)) continue;
    for (const s of seenAt(t, clock)) {
      if (!meets(me, s)) continue;
      if (soft(t) && !r.onGround && r.vy <= 0 && Math.max(was, r.y) > s.y + s.h * 0.45) {
        r.squashed = [...r.squashed, i];
        if (r.pound === 0) {
          r.vy = pad.jump ? W.highBounce : W.bounce;
          r.jumping = false;
        }
      } else if (r.safe <= 0) return hurt(r);
    }
  }
}

/** What others see of it. */
export type Look = 0 | 1 | 2 | 3;
export const lookOf = (r: Runner): Look => (r.hurt > 0 ? 3 : r.pound !== 0 ? 2 : r.onGround ? 0 : 1);
const round = (n: number) => Math.round(n * 10) / 10;
/** ROOM-28: a runner in a few numbers, with the race's clock. */
export const packed = (r: Runner, clock: number): At => [round(r.x), round(r.y), round(r.vx), round(r.vy), lookOf(r), Number(r.left), r.flags, Math.round(clock * 100) / 100];
export const isAt = (at: unknown): at is At => Array.isArray(at) && at.length === 8 && at.every((n) => typeof n === "number" && Number.isFinite(n)) && at[6] >= 0 && at[6] <= LEVEL.checkpoints.length && Number.isInteger(at[6]);
export function unpacked(at: At): { x: number; y: number; vx: number; vy: number; look: Look; left: boolean; flags: number; clock: number } {
  const [x, y, vx, vy, look, left, flags, clock] = at as [number, number, number, number, number, number, number, number];
  return { x, y, vx, vy, look: look as Look, left: left === 1, flags, clock };
}
