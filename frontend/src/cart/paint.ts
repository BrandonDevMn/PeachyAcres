import { scaleOf } from "../frame";
import { CART_PICTURES } from "../icons";
import { turnTo } from "./drive";
import type { Fruit } from "./game";
import { LINE, ROAD, SIZE, TREES, headingAt, pointAt } from "./track";

// Draws a race as consoles once did, docs/design/peachy-cart.md (CART-15): the ground is one flat picture, laid out row by row to the
// horizon, and carts and trees are flat pictures that face you, smaller the farther off. Few pixels, made large by a whole number.

/** About this many pixels across, whatever the phone. */
const ACROSS = 300;
/** Dots of the ground's picture to a unit of the track. */
const FINE = 2;
const GROUND = SIZE * FINE;
/** One tile of grass or dirt, in units. */
const TILE = 160;
const SHOWN = [0, 22, 45, 90, 135, 180];
const SHEET = 176;
/** The sky goes round this many times in a full turn. */
const SKIES = 4;
const CART_WIDE = 16;
const TREE_WIDE = 40;

export interface Shown {
  seat: string;
  fruit: Fruit;
  x: number;
  y: number;
  heading: number;
  wheel: number;
  /** On grass and moving: it shakes. */
  shaking: boolean;
}
export interface Scene {
  heading: number;
  carts: readonly Shown[];
  far: boolean;
}
/** Where a cart is on the screen, as shares of it: its middle, its top and how wide. */
export interface Spot {
  x: number;
  y: number;
  wide: number;
}

const sheet = (w: number, h: number): CanvasRenderingContext2D => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d", { willReadFrequently: true })!;
};
const picture = (src: string): HTMLImageElement => {
  const img = new Image();
  img.src = src;
  return img;
};
const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

interface Ground {
  size: number;
  dots: Uint32Array;
}
/** The whole track from above, and ever smaller copies for far away, so it doesn't flicker. */
function paintGround(grass: HTMLImageElement, dirt: HTMLImageElement): Ground[] {
  const g = sheet(GROUND, GROUND);
  const tiled = (img: HTMLImageElement) => {
    const pattern = g.createPattern(img, "repeat")!;
    pattern.setTransform(new DOMMatrix().scale((TILE * FINE) / img.naturalWidth));
    return pattern;
  };
  g.fillStyle = tiled(grass);
  g.fillRect(0, 0, GROUND, GROUND);
  g.scale(FINE, FINE);
  g.lineJoin = "round";
  const road = (width: number, style: string | CanvasPattern, dash: number[] = []) => {
    g.beginPath();
    LINE.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.lineWidth = width;
    g.strokeStyle = style;
    g.setLineDash(dash);
    g.stroke();
  };
  road(ROAD + 14, "#34241c");
  road(ROAD + 12, "#fff1df");
  road(ROAD + 12, "#d8573a", [16, 16]);
  road(ROAD + 1, "#8a5a33");
  // The pattern is sized in dots, and this is drawn in units.
  const pattern = tiled(dirt);
  pattern.setTransform(new DOMMatrix().scale(TILE / dirt.naturalWidth));
  road(ROAD, pattern);
  road(ROAD * 0.5, "rgba(255, 226, 170, 0.16)");
  g.setLineDash([]);
  g.save();
  g.translate(pointAt(0).x, pointAt(0).y);
  g.rotate(headingAt(0));
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 13; b++) {
      g.fillStyle = (a + b) % 2 ? "#34241c" : "#ffffff";
      g.fillRect(a * 6 - 9, b * 6 - 39, 6, 6);
    }
  }
  g.restore();
  const grounds: Ground[] = [];
  let from = g;
  for (let size = GROUND; size >= GROUND / 32; size /= 2) {
    if (size < GROUND) {
      const less = sheet(size, size);
      less.imageSmoothingQuality = "high";
      less.drawImage(from.canvas, 0, 0, size, size);
      from.canvas.width = 0; // a phone has only so much room for these
      from = less;
    }
    grounds.push({ size, dots: new Uint32Array(from.getImageData(0, 0, size, size).data.buffer) });
  }
  return grounds;
}

export class Painter {
  private readonly g: CanvasRenderingContext2D;
  private readonly carts: Record<Fruit, HTMLImageElement>;
  private readonly tree = picture(CART_PICTURES.tree);
  private readonly skyArt = picture(CART_PICTURES.sky);
  private readonly grass = picture(CART_PICTURES.grass);
  private readonly dirt = picture(CART_PICTURES.dirt);
  private grounds: Ground[] | null = null;
  private sky: HTMLCanvasElement | null = null;
  private rows: ImageData | null = null;
  private dots = new Uint32Array(0);
  /** Pictures already shrunk to a size, so they stay sharp and are shrunk once. */
  private readonly kept = new Map<string, HTMLCanvasElement>();
  private wide = 0;
  private high = 0;
  private horizon = 0;
  /** How strongly far things shrink. */
  private lens = 0;

  private constructor(private readonly canvas: HTMLCanvasElement, g: CanvasRenderingContext2D) {
    this.g = g;
    this.carts = Object.fromEntries(Object.entries(CART_PICTURES.carts).map(([fruit, src]) => [fruit, picture(src)])) as Record<Fruit, HTMLImageElement>;
  }
  /** Null where nothing can be drawn. */
  static on(canvas: HTMLCanvasElement): Painter | null {
    const g = canvas.getContext?.("2d", { alpha: false });
    return g ? new Painter(canvas, g) : null;
  }

  /** Fits the canvas to its place on the page. */
  private fit(): boolean {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return false;
    const dpr = (window.devicePixelRatio || 1) * scaleOf(this.canvas);
    const by = Math.max(1, Math.round((clientWidth * dpr) / ACROSS));
    const wide = Math.round((clientWidth * dpr) / by);
    const high = Math.round((clientHeight * dpr) / by);
    if (wide === this.wide && high === this.high) return true;
    this.wide = this.canvas.width = wide;
    this.high = this.canvas.height = high;
    this.horizon = Math.round(high * 0.33);
    this.lens = wide * 0.8;
    this.rows = this.g.createImageData(wide, high - this.horizon);
    this.dots = new Uint32Array(this.rows.data.buffer);
    this.sky = null;
    this.kept.clear();
    return true;
  }

  draw({ heading, carts, far }: Scene): Map<string, Spot> {
    const spots = new Map<string, Spot>();
    const me = carts[0];
    if (!me || !this.fit()) return spots;
    const { g, wide, high, horizon, lens } = this;
    const back = far ? 64 : 44;
    const up = ((high * 0.86 - horizon) * 44) / lens * (far ? 1.25 : 1);
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const eyeX = me.x - cos * back;
    const eyeY = me.y - sin * back;
    g.imageSmoothingEnabled = false;
    this.drawSky(heading);
    this.drawGround(eyeX, eyeY, cos, sin, up);
    const things: { z: number; by: number; x: number; y: number; cart: Shown | null }[] = [];
    const add = (x: number, y: number, cart: Shown | null) => {
      const z = (x - eyeX) * cos + (y - eyeY) * sin;
      if (z < 14 || z > 640) return;
      const by = lens / z;
      const at = wide / 2 + ((y - eyeY) * cos - (x - eyeX) * sin) * by;
      if (at > -90 && at < wide + 90) things.push({ z, by, x: at, y: horizon + up * by, cart });
    };
    for (const t of TREES) add(t.x, t.y, null);
    for (const c of carts) add(c.x, c.y, c);
    things.sort((a, b) => b.z - a.z);
    for (const { by, x, y, cart } of things) {
      if (!cart) this.drawTree(x, y, by);
      else {
        const w = Math.max(4, Math.round(CART_WIDE * by));
        this.drawCart(cart, x, y, w, turnTo(cart.heading + cart.wheel * 0.16 - heading));
        spots.set(cart.seat, { x: x / wide, y: (y - w * 0.76) / high, wide: w / wide });
      }
    }
    return spots;
  }

  private drawSky(heading: number): void {
    const { g, wide, horizon, lens } = this;
    g.fillStyle = "#009dff";
    g.fillRect(0, 0, wide, horizon);
    if (!this.sky) {
      if (!ready(this.skyArt)) return;
      const w = Math.round((lens * Math.PI * 2) / SKIES);
      const c = sheet(w, Math.round((w * this.skyArt.naturalHeight) / this.skyArt.naturalWidth));
      c.imageSmoothingQuality = "high";
      c.drawImage(this.skyArt, 0, 0, c.canvas.width, c.canvas.height);
      this.sky = c.canvas;
    }
    const w = this.sky.width;
    const turns = (heading / (Math.PI * 2)) * SKIES;
    for (let x = -Math.floor((turns - Math.floor(turns)) * w); x < wide; x += w) g.drawImage(this.sky, x, horizon - this.sky.height);
  }

  private drawGround(eyeX: number, eyeY: number, cos: number, sin: number, up: number): void {
    const { g, wide, high, horizon, lens, dots } = this;
    if (!this.grounds && ready(this.grass) && ready(this.dirt)) this.grounds = paintGround(this.grass, this.dirt);
    if (!this.grounds) {
      g.fillStyle = "#5fa52a";
      return g.fillRect(0, horizon, wide, high - horizon);
    }
    for (let y = 0; y < high - horizon; y++) {
      const off = (up * lens) / (y + 0.7);
      const each = off / lens;
      let level = 0;
      while (level < this.grounds.length - 1 && each * FINE > 1.15 * (1 << level)) level++;
      const { size, dots: from } = this.grounds[level]!;
      const by = size / SIZE;
      let x = (eyeX + cos * off + (sin * each * wide) / 2) * by;
      let z = (eyeY + sin * off - (cos * each * wide) / 2) * by;
      const stepX = -sin * each * by;
      const stepZ = cos * each * by;
      // Past the edge the grass goes on: a tile of it, from the corner.
      const tile = Math.round(TILE * by);
      for (let i = y * wide, end = i + wide; i < end; i++) {
        let u = Math.floor(x);
        let v = Math.floor(z);
        if (u < 0 || v < 0 || u >= size || v >= size) {
          u = ((u % tile) + tile) % tile;
          v = ((v % tile) + tile) % tile;
        }
        dots[i] = from[v * size + u]!;
        x += stepX;
        z += stepZ;
      }
    }
    g.putImageData(this.rows!, 0, horizon);
  }

  private drawTree(x: number, y: number, by: number): void {
    if (!ready(this.tree)) return;
    const w = Math.max(3, Math.round(TREE_WIDE * by));
    const h = Math.round((w * this.tree.naturalHeight) / this.tree.naturalWidth);
    this.g.drawImage(this.sized("tree", this.tree, 0, this.tree.naturalWidth, this.tree.naturalHeight, w, h, false), Math.round(x - w / 2), Math.round(y - h), w, h);
  }

  private drawCart(c: Shown, x: number, y: number, w: number, turned: number): void {
    const { g } = this;
    g.fillStyle = "rgba(52, 36, 28, 0.33)";
    g.beginPath();
    g.ellipse(x, y - w * 0.04, w * 0.36, w * 0.1, 0, 0, Math.PI * 2);
    g.fill();
    if (c.shaking) {
      const dot = Math.max(1, Math.round(w / 28));
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k % 2 ? "#7cc242" : "#d08a3c";
        g.fillRect(x + (Math.random() - 0.5) * w, y - Math.random() * w * 0.25, dot, dot);
      }
    }
    const art = this.carts[c.fruit];
    if (!ready(art)) return;
    const degrees = (Math.abs(turned) * 180) / Math.PI;
    let angle = 0;
    SHOWN.forEach((d, i) => {
      if (Math.abs(d - degrees) < Math.abs(SHOWN[angle]! - degrees)) angle = i;
    });
    const flip = turned < 0 && angle > 0 && angle < 5;
    g.drawImage(this.sized(c.fruit, art, angle * SHEET, SHEET, SHEET, w, w, flip), Math.round(x - w / 2), Math.round(y - w * 0.86) - (c.shaking && Math.random() < 0.5 ? 1 : 0), w, w);
  }

  private sized(name: string, art: HTMLImageElement, x: number, w: number, h: number, toW: number, toH: number, flip: boolean): HTMLCanvasElement {
    // Large ones are close and gone at once: a few sizes do.
    if (toW > 96) {
      const by = Math.ceil(toW / 32) * 32;
      toH = Math.round((toH * by) / toW);
      toW = by;
    }
    const key = `${name} ${x} ${flip} ${toW}`;
    const before = this.kept.get(key);
    if (before) return before;
    let from: CanvasImageSource = art;
    while (w / 2 >= toW) {
      const half = sheet(Math.round(w / 2), Math.round(h / 2));
      half.drawImage(from, x, 0, w, h, 0, 0, half.canvas.width, half.canvas.height);
      from = half.canvas;
      x = 0;
      w = half.canvas.width;
      h = half.canvas.height;
    }
    const g = sheet(toW, toH);
    g.imageSmoothingQuality = "high";
    if (flip) {
      g.translate(toW, 0);
      g.scale(-1, 1);
    }
    g.drawImage(from, x, 0, w, h, 0, 0, toW, toH);
    // Hard edges, as pixels have.
    const all = g.getImageData(0, 0, toW, toH);
    for (let i = 3; i < all.data.length; i += 4) all.data[i] = all.data[i]! > 110 ? 255 : 0;
    g.putImageData(all, 0, 0);
    this.kept.set(key, g.canvas);
    return g.canvas;
  }
}
