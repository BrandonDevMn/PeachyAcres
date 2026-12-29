// How fish swim in the aquarium, docs/ux/aquarium.md (AQUAUI-3). Pure: the page gives the time and the dice, and
// draws what comes back. Only for show, and only on the phone.

export interface Tank {
  width: number;
  height: number;
}
export interface Swimmer {
  /** Its middle, in points from the tank's top left. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 1 facing right, -1 left, and in between while it turns. */
  face: number;
  /** Where it's going, how fast, and for how many more seconds before it changes its mind. */
  toX: number;
  toY: number;
  speed: number;
  left: number;
  /** Nearer the glass is bigger: 0.8 to 1.1. */
  depth: number;
  /** The height it likes, and drifts around. */
  home: number;
  /** Seconds since it started, for the bob. */
  age: number;
}

/** A fish's picture, in points, before its depth. The user's (2026-12-28). */
export const FISH_SIZE = 96;
/** The bob, up and down, in points. */
const BOB = 3;
/** How far its middle stays from the glass, so no fin ever touches it. */
export const MARGIN = (FISH_SIZE * 1.1) / 2 + BOB + 4;

const between = (random: () => number, from: number, to: number) => from + random() * (to - from);
/** The part of a tank's picture that's sand, at the bottom (AQUAUI-3). */
const SAND = 0.08;
/** The water in a box whose picture covers it from the bottom up. `shape` is the picture's width over its height: in a wide box
 *  the picture is taller than the box, and its sand with it. */
export const waterIn = ({ width, height }: Tank, shape: number): Tank => ({ width, height: height - SAND * Math.max(height, width / shape) });
/** Keeps it inside. One swimming in from outside may stay as far out as it was, never further. */
const inside = (now: number, was: number, size: number) => Math.min(Math.max(now, Math.min(MARGIN, was)), Math.max(size - MARGIN, was));

/** Somewhere new to go: mostly to the other side, and a little above or below its own height. */
function headFor(fish: Swimmer, tank: Tank, random: () => number): Swimmer {
  const drift = tank.height * 0.12;
  const across = random() < 0.75;
  const middle = tank.width / 2;
  const [from, to] = !across ? [MARGIN, tank.width - MARGIN] : fish.x < middle ? [middle, tank.width - MARGIN] : [MARGIN, middle];
  return {
    ...fish,
    toX: between(random, from, to),
    toY: Math.min(Math.max(fish.home + between(random, -drift, drift), MARGIN), tank.height - MARGIN),
    speed: between(random, 16, 46),
    left: between(random, 4, 10),
  };
}

/** The tank's nth fish: already home, or (`entering`) swimming in from a side. */
export function startSwimming(n: number, tank: Tank, random: () => number, entering = false): Swimmer {
  const right = random() < 0.5;
  const x = entering ? (right ? -FISH_SIZE : tank.width + FISH_SIZE) : between(random, MARGIN, tank.width - MARGIN);
  // Steps of the golden ratio spread any number of fish over the whole height.
  const y = MARGIN + (((n + 0.5) * 0.618034) % 1) * (tank.height - 2 * MARGIN);
  const fish = headFor({ x, y, vx: 0, vy: 0, face: right ? 1 : -1, toX: x, toY: y, speed: 0, left: 0, depth: between(random, 0.8, 1.1), home: y, age: between(random, 0, 6) }, tank, random);
  // A new one makes a proper entrance: straight for the middle.
  return entering ? { ...fish, toX: tank.width / 2, speed: 60, left: 10 } : fish;
}

/** Where it is `seconds` later. */
export function swim(before: Swimmer, tank: Tank, seconds: number, random: () => number): Swimmer {
  const there = Math.hypot(before.toX - before.x, before.toY - before.y) < 12;
  const fish = there || before.left <= 0 ? headFor(before, tank, random) : before;
  const dx = fish.toX - fish.x;
  const dy = fish.toY - fish.y;
  const far = Math.hypot(dx, dy) || 1;
  // It eases into a new direction instead of snapping to it.
  const ease = Math.min(1, seconds * 1.4);
  const vx = fish.vx + ((dx / far) * fish.speed - fish.vx) * ease;
  const vy = fish.vy + ((dy / far) * fish.speed - fish.vy) * ease;
  const facing = Math.abs(vx) < 3 ? Math.sign(fish.face) || 1 : Math.sign(vx);
  return {
    ...fish,
    vx,
    vy,
    x: inside(fish.x + vx * seconds, fish.x, tank.width),
    y: inside(fish.y + vy * seconds, fish.y, tank.height),
    face: fish.face + (facing - fish.face) * Math.min(1, seconds * 9),
    left: fish.left - seconds,
    age: fish.age + seconds,
  };
}

/** The CSS that draws it: in place, bobbing, nose a little up or down, facing its way. */
export function drawn({ x, y, vx, vy, face, depth, age }: Swimmer): string {
  const bob = Math.sin(age * 1.8) * BOB;
  const tilt = Math.atan2(vy, Math.abs(vx) + 20) * 25 * face;
  return `translate3d(${(x - FISH_SIZE / 2).toFixed(1)}px, ${(y - FISH_SIZE / 2 + bob).toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg) scale(${(face * depth).toFixed(3)}, ${depth.toFixed(3)})`;
}

/** AQUAUI-6: still, and spread out in rows, for Reduce Motion. */
export function resting(n: number, of: number, tank: Tank): Swimmer {
  const perRow = 3;
  const rows = Math.ceil(of / perRow);
  const row = Math.floor(n / perRow);
  const inRow = Math.min(perRow, of - row * perRow);
  const spot = (i: number, count: number, size: number) => MARGIN + ((i + 0.5) / count) * (size - 2 * MARGIN);
  const x = spot(n % perRow, inRow, tank.width);
  const y = spot(row, rows, tank.height);
  return { x, y, vx: 0, vy: 0, face: n % 2 ? -1 : 1, toX: x, toY: y, speed: 0, left: 0, depth: 1, home: y, age: 0 };
}
