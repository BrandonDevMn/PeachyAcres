import { balance } from "@shared/balance";
import { gapAt, speedAt } from "@shared/hay-there";

// Hay There's flight, docs/design/hay-there.md (HAY-2 to HAY-4): pure functions over a world 360 points
// wide and 480 tall. It runs on the phone (HAY-7).

export const WIDTH = 360;
export const HEIGHT = 480;
export const GROUND = 16;
export const BALE = 48;
/** The hen's picture, and the smaller box that can hit things. */
export const HEN = { x: 84, size: 48, halfWidth: 14, halfHeight: 12 } as const;

const GRAVITY = 1250;
const FLAP = -365;
const FASTEST_FALL = 520;
/** Steps are this short, whatever the screen's speed, so every phone flies the same. */
export const STEP = 1 / 120;
/** The least hay above and below a gap, and the most a gap moves from one tower to the next. */
const EDGE = 40;
const DRIFT = 100;

export interface Tower {
  /** The left edge. */
  x: number;
  /** The gap's top and bottom. */
  top: number;
  bottom: number;
  passed: boolean;
}

export interface Flight {
  /** The hen's middle, and how fast she falls. */
  y: number;
  falling: number;
  towers: Tower[];
  /** Towers sent in so far, and passed so far. */
  sent: number;
  bales: number;
  /** How far she's flown, for the backdrop. */
  flown: number;
  crashed: boolean;
}

export const ready = (): Flight => ({ y: HEIGHT * 0.45, falling: 0, towers: [], sent: 0, bales: 0, flown: 0, crashed: false });

export const flap = (f: Flight): Flight => (f.crashed ? f : { ...f, falling: FLAP });

function nextTower(f: Flight, x: number, random: () => number): Tower {
  const gap = gapAt(f.sent);
  const low = EDGE;
  const high = HEIGHT - GROUND - EDGE - gap;
  const before = f.towers.at(-1);
  const from = before ? Math.max(low, before.top - DRIFT) : low;
  const to = before ? Math.min(high, before.top + DRIFT) : high;
  const top = from + random() * (to - from);
  return { x, top, bottom: top + gap, passed: false };
}

/** One STEP later. */
export function step(f: Flight, random: () => number): Flight {
  if (f.crashed) return f;
  const falling = Math.min(FASTEST_FALL, f.falling + GRAVITY * STEP);
  const y = Math.max(HEN.halfHeight, f.y + falling * STEP); // the top of the sky stops her, no harm done
  const moved = speedAt(f.bales) * STEP;
  let bales = f.bales;
  const towers = f.towers
    .map((t) => {
      const x = t.x - moved;
      const passed = t.passed || x + BALE < HEN.x - HEN.halfWidth;
      if (passed && !t.passed) bales++;
      return { ...t, x, passed };
    })
    .filter((t) => t.x > -BALE);
  let sent = f.sent;
  const last = towers.at(-1);
  if (!last || last.x <= WIDTH + BALE - balance.hayThere.apart) {
    towers.push(nextTower({ ...f, towers, sent }, last ? last.x + balance.hayThere.apart : WIDTH + BALE, random));
    sent++;
  }
  const hit = towers.some((t) => t.x < HEN.x + HEN.halfWidth && t.x + BALE > HEN.x - HEN.halfWidth && (y - HEN.halfHeight < t.top || y + HEN.halfHeight > t.bottom));
  const landed = y + HEN.halfHeight >= HEIGHT - GROUND;
  return { y, falling, towers, sent, bales, flown: f.flown + moved, crashed: hit || landed };
}

/** After a crash she drops to the ground: only for show. */
export function tumble(f: Flight, seconds: number): Flight {
  const falling = Math.max(0, f.falling) + GRAVITY * seconds;
  return { ...f, falling, y: Math.min(HEIGHT - GROUND - HEN.halfHeight, f.y + falling * seconds) };
}
