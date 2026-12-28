import { scaleOf } from "../frame";
import type { Fruit } from "../cart/game";
import { DASH_PICTURES } from "../icons";
import { type Box, CRATE, GOAL, HAY_RADIUS, LEVEL, seenAt } from "./level";
import type { Look, Runner } from "./run";
import { lookOf } from "./run";

// Draws the farm hills, docs/design/peachy-dash.md (DASH-20, DASH-21). The pictures are served at the size they're drawn, `DOTS` to a unit,
// and the whole canvas is made larger by a whole number, so every dot is the same size.

const DOTS = 2;
/** About this many dots across, whatever the phone. */
const ACROSS = 640;
/** Where the player stands on the screen, and the ground they last stood on. */
const LEFT = 0.36;
const LOW = 0.7;
const CELL = 96;
/** From the top of a runner's picture to its feet. */
const FEET = 81;
const GRASS_UP = 6;
const INK = "#34241c";

export interface Drawn {
  seat: string;
  fruit: Fruit;
  x: number;
  y: number;
  vx: number;
  left: boolean;
  look: Look;
}
export interface Scene {
  me: Runner;
  seat: string;
  fruit: Fruit;
  ghosts: readonly Drawn[];
  clock: number;
  /** Reduce motion: nothing flies apart (DASH-23). */
  still: boolean;
}
/** Where a runner's head is on the screen, as shares of it. */
export interface Spot {
  x: number;
  y: number;
}
/** Something of the player's own that has just gone. */
interface Gone {
  when: number;
  x: number;
  y: number;
}

const picture = (src: string): HTMLImageElement => {
  const img = new Image();
  img.src = src;
  return img;
};
const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;
/** DASH-21: the pose, from how it moves: the legs go with the ground, not with time. */
export const poseOf = (r: Pick<Drawn, "x" | "vx" | "look">): number => (r.look === 0 ? (Math.abs(r.vx) < 8 ? 0 : [1, 2, 3, 2][((Math.floor(r.x / 13) % 4) + 4) % 4]!) : r.look === 2 ? 5 : 4);

export class Painter {
  private readonly art = Object.fromEntries(Object.entries(DASH_PICTURES.things).map(([k, src]) => [k, picture(src)])) as Record<keyof typeof DASH_PICTURES.things, HTMLImageElement>;
  private readonly runners = Object.fromEntries(Object.entries(DASH_PICTURES.runners).map(([k, src]) => [k, picture(src)])) as Record<Fruit, HTMLImageElement>;
  private dirt: CanvasPattern | null = null;
  private wide = 0;
  private high = 0;
  private camera: { x: number; y: number } | null = null;
  private ground = 0;
  private readonly squashed = new Map<number, Gone>();
  private readonly broken = new Map<number, Gone>();

  private constructor(private readonly canvas: HTMLCanvasElement, private readonly g: CanvasRenderingContext2D) {}
  /** Null where nothing can be drawn. */
  static on(canvas: HTMLCanvasElement): Painter | null {
    const g = canvas.getContext?.("2d", { alpha: false });
    return g ? new Painter(canvas, g) : null;
  }

  private fit(): boolean {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return false;
    const dpr = (window.devicePixelRatio || 1) * scaleOf(this.canvas);
    const by = Math.max(1, Math.round((clientWidth * dpr) / ACROSS));
    const wide = Math.round((clientWidth * dpr) / by);
    const high = Math.round((clientHeight * dpr) / by);
    if (wide !== this.wide || high !== this.high) {
      this.wide = this.canvas.width = wide;
      this.high = this.canvas.height = high;
    }
    return true;
  }

  draw(scene: Scene): Map<string, Spot> {
    const spots = new Map<string, Spot>();
    if (!this.fit()) return spots;
    const { g, wide, high, art } = this;
    const { me, clock } = scene;
    g.imageSmoothingEnabled = false;
    // DASH-20: the ground stays still while they jump, and moves only when they stand higher or lower.
    if (me.onGround) this.ground = me.y;
    const to = { x: me.x - (wide * LEFT) / DOTS, y: this.ground };
    const c = this.camera;
    const far = !c || Math.abs(c.x - to.x) > 200;
    this.camera = { x: far ? to.x : c.x + (to.x - c.x) * 0.25, y: far ? to.y : c.y + (to.y - c.y) * 0.07 };
    this.camera.x = Math.max(LEVEL.solids[0]!.x + 4, Math.min(LEVEL.end - wide / DOTS - 4, this.camera.x));
    const sx = (x: number) => Math.round((x - this.camera!.x) * DOTS);
    const sy = (y: number) => Math.round(high * LOW - (y - this.camera!.y) * DOTS);
    const seen = (x: number, w: number) => sx(x + w) > -120 && sx(x) < wide + 120;
    const put = (img: HTMLImageElement, x: number, y: number) => ready(img) && g.drawImage(img, x, y);

    this.behind(sy);
    for (const s of LEVEL.solids) {
      if (!seen(s.x, s.w) || s.y < -100) continue;
      // Under a slab it's dark, and in the shaft beside it, up to the crates that close it.
      g.fillStyle = "#3b2119";
      g.fillRect(sx(s.x), sy(s.y), s.w * DOTS, 40 * DOTS);
      if (LEVEL.solids.some((k) => k.y > -100 && k.x + k.w === s.x - CRATE * 2)) g.fillRect(sx(s.x - CRATE * 2), sy(s.y + s.h), CRATE * 2 * DOTS, (s.h + 40) * DOTS);
    }
    put(art.finish, sx(GOAL) - 20, sy(this.floorAt(GOAL)) - 189);
    LEVEL.checkpoints.forEach((f, i) => seen(f.x, 40) && put(me.flags > i ? art.flagUp : art.flagDown, sx(f.x) - 8, sy(f.y) - 103));
    for (const p of LEVEL.platforms) if (seen(p.x, p.w)) this.plank(sx(p.x), sy(p.y), p.w * DOTS);
    for (const s of LEVEL.solids) if (seen(s.x, s.w)) this.solid(s, sx, sy);
    this.notice(me, clock);
    LEVEL.crates.forEach((k, i) => {
      if (!seen(k.x, CRATE)) return;
      const gone = this.broken.get(i);
      if (!gone) put(art.crate, sx(k.x), sy(k.y));
      else if (!scene.still) this.pieces(sx(k.x), sy(k.y), clock - gone.when);
    });
    LEVEL.dangers.forEach((d, i) => {
      if (d.kind === "thorns") {
        if (seen(d.x, 44)) put(art.thorns, sx(d.x), sy(d.y) - 31);
        return;
      }
      const gone = this.squashed.get(i);
      if (gone) return this.squash(d.kind, sx(gone.x), sy(gone.y), clock - gone.when, scene.still);
      for (const s of seenAt(d, Math.max(0, clock))) {
        if (!seen(s.x, s.w)) continue;
        if (d.kind === "beetle") this.cell(art.beetle, 76, Math.floor(s.turn * 6) % 2, sx(s.x + s.w / 2), sy(s.y) - 55, !s.left);
        else if (d.kind === "crow") this.cell(art.crow, 82, s.diving ? 2 : Math.floor(s.turn * 7) % 2, sx(s.x + s.w / 2), sy(s.y + s.h / 2) - 41, !s.left);
        else if (ready(art.hay)) {
          g.save();
          g.translate(sx(s.x + s.w / 2), sy(s.y + s.h / 2));
          // In twelfths, so its dots don't crawl.
          g.rotate((Math.round((s.turn / Math.PI) * 12) / 12) * Math.PI);
          g.drawImage(art.hay, -HAY_RADIUS * DOTS - 2, -HAY_RADIUS * DOTS - 2);
          g.restore();
        }
      }
    });
    // DASH-2: everyone else is see-through, and behind.
    g.globalAlpha = 0.45;
    for (const o of scene.ghosts) {
      if (!seen(o.x, 10)) continue;
      this.runner(o, sx(o.x), sy(o.y), clock);
      spots.set(o.seat, { x: sx(o.x) / wide, y: (sy(o.y) - 64) / high });
    }
    g.globalAlpha = 1;
    // DASH-14: nothing can hurt them now.
    if (!(me.safe > 0 && Math.floor(clock * 10) % 2)) this.runner({ ...me, seat: scene.seat, fruit: scene.fruit, look: lookOf(me) }, sx(me.x), sy(me.y), clock);
    return spots;
  }

  private floorAt(x: number): number {
    const s = LEVEL.solids.find((k) => k.x <= x && k.x + k.w > x)!;
    return s.y + s.h;
  }

  /** The sky and two rows of hills, the nearer the faster. */
  private behind(sy: (y: number) => number): void {
    const { g, wide, high, art, camera } = this;
    g.fillStyle = "#8ed0ff";
    g.fillRect(0, 0, wide, high);
    const row = (img: HTMLImageElement, by: number, bottom: number, below: string) => {
      if (!ready(img)) return;
      const w = img.naturalWidth;
      const at = Math.round(camera!.x * DOTS * by);
      for (let x = -(((at % w) + w) % w); x < wide; x += w) g.drawImage(img, x, bottom - img.naturalHeight);
      g.fillStyle = below;
      g.fillRect(0, bottom, wide, high - bottom);
    };
    const line = Math.round(high * LOW + (sy(0) - high * LOW) * 0.3);
    row(art.far, 0.08, line + 10, "#9ad4c4");
    row(art.near, 0.3, line + 110, "#3f7a2c");
  }

  private solid(s: Box, sx: (x: number) => number, sy: (y: number) => number): void {
    const { g, art } = this;
    const deep = s.y < -100;
    const x = sx(s.x);
    const y = sy(s.y + s.h);
    const w = s.w * DOTS;
    const bottom = deep ? this.high : sy(s.y);
    const from = s.x;
    if (!this.dirt && ready(art.dirt)) this.dirt = g.createPattern(art.dirt, "repeat");
    g.save();
    // Laid from one place in the level, not on the screen: the same stones wherever a piece of ground begins, and they go up and down with it.
    g.translate(x - ((from * DOTS) % 192), sy(0));
    g.fillStyle = this.dirt ?? "#8a4327";
    g.fillRect((from * DOTS) % 192, y - sy(0), w, bottom - y);
    g.restore();
    // An edge only where there's air beside it.
    g.fillStyle = INK;
    for (const [side, at] of [[s.x, x], [s.x + s.w, x + w - 3]] as const) {
      const next = LEVEL.solids.find((k) => k !== s && k.y < -100 === deep && (side === s.x ? k.x + k.w === side : k.x === side));
      const to = next ? Math.max(y, sy(next.y + next.h)) : bottom;
      g.fillRect(at, y, 3, to - y);
    }
    if (!deep) g.fillRect(x, bottom - 3, w, 3);
    if (!ready(art.grass)) return;
    const long = art.grass.naturalWidth;
    for (let at = 0; at < w; at += long) {
      const part = Math.min(long, w - at);
      g.drawImage(art.grass, 0, 0, part, art.grass.naturalHeight, x + at, y - GRASS_UP, part, art.grass.naturalHeight);
    }
  }

  /** The platform's picture, with its middle as long as it needs to be. */
  private plank(x: number, y: number, w: number): void {
    const { g, art } = this;
    if (!ready(art.platform)) return;
    const h = art.platform.naturalHeight;
    const end = 14;
    g.drawImage(art.platform, 0, 0, w - end, h, x, y, w - end, h);
    g.drawImage(art.platform, art.platform.naturalWidth - end, 0, end, h, x + w - end, y, end, h);
  }

  /** One of a row of pictures, painted facing left (runners: right). */
  private cell(img: HTMLImageElement, size: number, n: number, x: number, y: number, flip: boolean): void {
    if (!ready(img)) return;
    const { g } = this;
    if (!flip) return void g.drawImage(img, n * size, 0, size, size, x - size / 2, y, size, size);
    g.save();
    g.translate(x, y);
    g.scale(-1, 1);
    g.drawImage(img, n * size, 0, size, size, -size / 2, 0, size, size);
    g.restore();
  }

  private runner(r: Drawn, x: number, y: number, clock: number): void {
    const img = this.runners[r.fruit];
    if (r.look !== 3) return this.cell(img, CELL, poseOf(r), x, y - FEET, r.left);
    // Hurt: head over heels.
    const { g } = this;
    g.save();
    g.translate(x, y - 30);
    g.rotate((Math.floor(clock * 12) % 8) * (Math.PI / 4));
    this.cell(img, CELL, 4, 0, -CELL / 2, r.left);
    g.restore();
  }

  /** Keeps when each of the player's own things went, and forgets them when they're back. */
  private notice(me: Runner, clock: number): void {
    for (const [ids, kept, at] of [
      [me.squashed, this.squashed, (i: number) => { const s = seenAt(LEVEL.dangers[i]!, clock)[0]!; return { x: s.x + s.w / 2, y: s.y }; }],
      [me.broken, this.broken, (i: number) => LEVEL.crates[i]!],
    ] as const) {
      for (const i of kept.keys()) if (!ids.includes(i)) kept.delete(i);
      for (const i of ids) if (!kept.has(i)) kept.set(i, { when: clock, x: at(i).x, y: at(i).y });
    }
  }
  private squash(kind: "beetle" | "crow" | "hay", x: number, y: number, ago: number, still: boolean): void {
    if (kind === "beetle" && ago < 0.5) this.cell(this.art.beetle, 76, 2, x, y - 56, false);
    if (kind === "crow" && ago < 0.8 && !still) this.cell(this.art.crow, 82, 1, x, y - 41 + ago * ago * 1100, false);
  }
  /** A crate's four quarters fly apart. */
  private pieces(x: number, y: number, ago: number): void {
    if (ago > 0.6 || !ready(this.art.crate)) return;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const across = (i ? 1 : -1) * ago * 130;
      const down = ago * ago * 900 - (j ? 120 : 220) * ago;
      this.g.drawImage(this.art.crate, i * 24, j * 24, 24, 24, Math.round(x + i * 24 + across), Math.round(y + j * 24 + down), 24, 24);
    }
  }
}
