// The farm hills, docs/design/peachy-dash.md: one level, the same for everyone. Up is more. Everything that moves is only a question of the
// race's clock, so it's in the same place on every phone (DASH-12).

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Ground and slabs of it: solid from every side. */
export type Solid = Box;
/** Wooden platforms: only their top is there, and only from above. */
export interface Platform {
  x: number;
  y: number;
  w: number;
}
export interface Beetle {
  kind: "beetle";
  from: number;
  to: number;
  y: number;
  phase: number;
}
export interface Crow {
  kind: "crow";
  /** The middle of its swoop, and the lowest it comes there. */
  x: number;
  y: number;
  phase: number;
}
export interface Hay {
  kind: "hay";
  /** It lands at `from` and rolls left to `to`. */
  from: number;
  to: number;
  y: number;
  phase: number;
}
export interface Thorns {
  kind: "thorns";
  x: number;
  y: number;
}
export type Danger = Beetle | Crow | Hay | Thorns;

export const CRATE = 24;
const DEEP = -160;
const BEETLE_SPEED = 32;
export const HAY_RADIUS = 13;
const HAY_SPEED = 85;
const HAY_EVERY = 3.4;
const HAY_DROP = 0.8;
const CROW_SECONDS = 4.4;
const CROW_WIDE = 75;
const CROW_HIGH = 95;

export interface Level {
  solids: Solid[];
  platforms: Platform[];
  crates: Platform[];
  dangers: Danger[];
  checkpoints: { x: number; y: number }[];
  goal: number;
  end: number;
}

function build(): Level {
  const level: Level = { solids: [], platforms: [], crates: [], dangers: [], checkpoints: [], goal: 0, end: 0 };
  let x = -200;
  let top = 0;
  /** Ground this long, `up` higher than the last. What's on it is counted from its start. */
  const land = (w: number, up = 0, ...on: ((x: number, y: number) => void)[]) => {
    top += up;
    level.solids.push({ x, y: DEEP, w, h: top - DEEP });
    for (const put of on) put(x, top);
    x += w;
  };
  const pit = (w: number, ...over: ((x: number, y: number) => void)[]) => {
    for (const put of over) put(x, top);
    x += w;
  };
  let n = 0;
  const beetle = (at: number, w = 70) => (gx: number, gy: number) => void level.dangers.push({ kind: "beetle", from: gx + at, to: gx + at + w, y: gy, phase: (n += 1.37) });
  const crow = (at: number, low = 6) => (gx: number, gy: number) => void level.dangers.push({ kind: "crow", x: gx + at, y: gy + low, phase: (n += 1.37) });
  const hay = (from: number, to: number) => (gx: number, gy: number) => void level.dangers.push({ kind: "hay", from: gx + from, to: gx + to, y: gy, phase: (n += 1.37) });
  const thorns = (at: number) => (gx: number, gy: number) => void level.dangers.push({ kind: "thorns", x: gx + at, y: gy });
  const crates = (at: number, ...highs: number[]) => (gx: number, gy: number) => highs.forEach((high, i) => { for (let k = 0; k < high; k++) level.crates.push({ x: gx + at + i * CRATE, y: gy + (k + 1) * CRATE, w: CRATE }); });
  const plank = (at: number, up: number, w: number) => (gx: number, gy: number) => void level.platforms.push({ x: gx + at, y: gy + up, w });
  const slab = (at: number, up: number, w: number, h: number) => (gx: number, gy: number) => void level.solids.push({ x: gx + at, y: gy + up, w, h });
  const flag = (at: number) => (gx: number, gy: number) => void level.checkpoints.push({ x: gx + at, y: gy });

  // The start: a beetle, a step, a first pit.
  land(560);
  land(330, 0, beetle(60, 90));
  land(200, 24);
  land(240, 0, crates(110, 1, 2));
  pit(46);
  land(300, 0, thorns(150));
  land(260, -24, beetle(110, 80));
  pit(120, plank(28, 14, 64));
  land(420, 0, crow(210));
  // 1
  land(240, 0, flag(70));
  land(520, 0, hay(500, 6));
  pit(54);
  land(280, 24, beetle(60, 60), beetle(170, 60));
  land(200, 24, thorns(90));
  pit(190, plank(30, 16, 52), plank(116, 34, 52));
  land(380, 0, crow(170), crates(300, 1));
  land(260, 24, beetle(90, 100));
  // 2
  land(260, 0, flag(70));
  // A hill with a way under it: pound the crates in its roof, or run over the top.
  land(120, 24);
  land(110, 24);
  {
    const under = 78;
    top -= under;
    level.solids.push({ x, y: DEEP, w: 640, h: top - DEEP });
    for (const [at, w] of [[0, 70], [70 + CRATE * 2, 640 - 70 - CRATE * 2]] as const) slab(at, 40, w, under - 40)(x, top);
    // The crates that close it.
    for (const i of [0, 1]) level.crates.push({ x: x + 70 + i * CRATE, y: top + under, w: CRATE });
    for (const put of [thorns(250), beetle(330, 70), thorns(470), beetle(530, 70)]) put(x, top + under);
    x += 640;
  }
  land(120);
  pit(66);
  land(460, 0, hay(440, 6), crow(240, 40));
  pit(130, plank(36, 20, 58));
  land(220, 24, thorns(100));
  // 3
  land(260, 0, flag(70));
  land(230, 24, beetle(60, 90));
  pit(72);
  land(90, 24);
  pit(72);
  land(90, 0, thorns(23));
  pit(64);
  land(260, -24, crates(120, 1, 2, 3));
  land(340, -24, crow(130), crow(260));
  pit(210, plank(30, 14, 46), plank(130, 20, 46));
  land(460, 0, hay(440, 6), thorns(220));
  pit(76);
  land(200, 0, beetle(80, 60));
  level.goal = x + 130;
  land(480);
  level.end = x;
  return level;
}
export const LEVEL: Level = build();
export const START = 60;
export const GOAL = LEVEL.goal;

/** Where a danger is at a time, as the box that hurts, and how it looks. Null when it isn't there. */
export interface Seen extends Box {
  /** For the painter: which way it faces, how far it has turned or flapped. */
  left: boolean;
  turn: number;
  diving: boolean;
}
export function seenAt(d: Danger, clock: number): Seen[] {
  switch (d.kind) {
    case "thorns":
      return [{ x: d.x + 5, y: d.y, w: 34, h: 13, left: false, turn: 0, diving: false }];
    case "beetle": {
      const w = d.to - d.from;
      const gone = (((clock + d.phase) * BEETLE_SPEED) % (w * 2)) / w;
      return [{ x: d.from + w * (gone < 1 ? 1 - gone : gone - 1) - 10, y: d.y, w: 20, h: 15, left: gone < 1, turn: clock + d.phase, diving: false }];
    }
    case "crow": {
      const p = (((clock + d.phase) % CROW_SECONDS) / CROW_SECONDS) * 2;
      const left = p < 1;
      const wait = 0.45;
      const s = Math.max(0, ((p % 1) - wait) / (1 - wait));
      const across = left ? 1 - s * 2 : s * 2 - 1;
      return [{ x: d.x + across * CROW_WIDE - 11, y: d.y + CROW_HIGH * (1 - Math.sin(Math.PI * s)), w: 22, h: 14, left, turn: clock + d.phase, diving: s > 0.08 && s < 0.5 }];
    }
    case "hay": {
      const gap = HAY_SPEED * HAY_EVERY;
      const long = d.from - d.to;
      const all = Math.ceil((long + HAY_SPEED * HAY_DROP * 2) / gap) * gap;
      const out: Seen[] = [];
      for (let k = 0; k * gap < all; k++) {
        const gone = ((clock + d.phase) * HAY_SPEED + k * gap) % all - HAY_SPEED * HAY_DROP;
        const falls = gone > long ? (gone - long) / HAY_SPEED : 0;
        if (falls > HAY_DROP) continue;
        const r = HAY_RADIUS - 3;
        // It drops in from above, rolls, and falls off the end.
        const y = d.y + (gone < 0 ? ((-gone / HAY_SPEED) / HAY_DROP) ** 1.5 * 300 : 0) - falls * falls * 475;
        out.push({ x: d.from - Math.max(0, gone) - r, y: y + 3, w: r * 2, h: r * 2, left: true, turn: -Math.max(0, gone) / HAY_RADIUS, diving: false });
      }
      return out;
    }
  }
}
/** Can be squashed (DASH-11). */
export const soft = (d: Danger): boolean => d.kind === "beetle" || d.kind === "crow";
