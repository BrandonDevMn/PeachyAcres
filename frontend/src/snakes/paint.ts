import { balance } from "@shared/balance";
import { SNAKE_PICTURES, iconSrc } from "../icons";
import { type Point, radiusOf, reachOf, turnTo } from "./body";
import { type Crop, type Field, KINDS, type Snake } from "./field";
import type { SnakeId } from "./game";

// Draws the field, docs/design/garden-snakes.md (SNAKE-19, SNAKE-24). Snakes turn any way, so nothing here is drawn dot for dot.

const S = balance.snakes;
/** Sharper than this costs a phone more than it shows. */
const MOST_DOTS = 2.5;
/** A picture's cell, and the ball in the middle of it: a body piece is 298 of 512 wide. The tail's ball sits right of its middle. */
const CELL = 128;
const BALL = 298 / 512;
const TAIL_OFF = 50 / 512;
const [EYES, EATING, DIZZY, PLAIN, MARKED, TAIL] = [0, 1, 2, 3, 4, 5];
/** Between two body pieces, in halves of a snake's width, and every how many one has the snake's pattern. */
const APART = 0.72;
const MARKS = 3;
const TILE = 300;
/** The hedge: how far it reaches out of the field, and one stretch of it. The corner's picture is as thick at this size. */
const HEDGE = 72;
const STRETCH = S.field / 4;
const EDGE_HIGH = (STRETCH * 160) / 768;
const CORNER = 312;
const CROP = 17;
const DIZZY_SECONDS = 0.9;
const INK = "#34241c";

export interface Scene {
  field: Field;
  /** Whose snake is followed. */
  me: string;
  snakeOf: (seat: string) => SnakeId | undefined;
  nameOf: (seat: string) => string;
  hidden: (crop: number) => boolean;
  /** Seconds, for blinking. */
  clock: number;
  /** Reduce motion. */
  still: boolean;
}

const picture = (src: string): HTMLImageElement => {
  const img = new Image();
  img.src = src;
  return img;
};
const pictures = <K extends string>(of: Readonly<Record<K, string>>) => Object.fromEntries(Object.entries<string>(of).map(([k, src]) => [k, picture(src)])) as Record<K, HTMLImageElement>;
const ready = (img: HTMLImageElement | undefined): img is HTMLImageElement => !!img?.complete && img.naturalWidth > 0;

/** SNAKE-19: dots on the canvas for a unit of the field, and how much of the field that shows. */
export function seen(wide: number, high: number): { scale: number; w: number; h: number } {
  const scale = Math.min(wide, high) / S.view;
  return { scale, w: wide / scale, h: high / scale };
}
/** Where the picture starts, with `at` in its middle, but never showing what's beyond the hedge. */
export function cornerOf(at: Point, w: number, h: number): Point {
  const one = (p: number, size: number) => (size >= S.field + 2 * HEDGE ? (S.field - size) / 2 : Math.max(-HEDGE, Math.min(S.field + HEDGE - size, p - size / 2)));
  return { x: one(at.x, w), y: one(at.y, h) };
}
/** Mouth open for a crop just ahead. */
export function hungry(field: Field, s: Snake, hidden: (id: number) => boolean): boolean {
  const near = radiusOf(s.len) + 30;
  const { x, y, angle } = s.body;
  for (const c of field.crops.values()) if (!hidden(c.id) && Math.hypot(c.x - x, c.y - y) < near && Math.abs(turnTo(angle, Math.atan2(c.y - y, c.x - x))) < 1) return true;
  return false;
}

export class Painter {
  private readonly snakes = pictures(SNAKE_PICTURES.snakes);
  private readonly land = pictures(SNAKE_PICTURES.field);
  private readonly crops = KINDS.map((id) => picture(iconSrc(`item-${id}`)));
  private camera: Point = { x: S.field / 2, y: S.field / 2 };

  private constructor(private readonly canvas: HTMLCanvasElement, private readonly g: CanvasRenderingContext2D) {}
  /** Null where nothing can be drawn. */
  static on(canvas: HTMLCanvasElement): Painter | null {
    const g = canvas.getContext?.("2d", { alpha: false });
    return g ? new Painter(canvas, g) : null;
  }

  /** Answers where the player's head is, in points on the screen. */
  draw(scene: Scene): Point | null {
    const { canvas, g } = this;
    const { field, me, clock, still } = scene;
    const sharp = Math.min(MOST_DOTS, window.devicePixelRatio || 1);
    const [wide, high] = [Math.round(canvas.clientWidth * sharp), Math.round(canvas.clientHeight * sharp)];
    if (!wide || !high) return null;
    if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high });
    const { scale, w, h } = seen(wide, high);
    const mine = field.snakes.get(me);
    if (mine) this.camera = mine.body.at(mine.shown);
    const { x: left, y: top } = cornerOf(this.camera, w, h);
    const on = (x: number, y: number, r: number) => x > left - r && x < left + w + r && y > top - r && y < top + h + r;

    this.ground(left, top, w, h, scale);
    g.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    for (const c of field.crops.values()) if (on(c.x, c.y, CROP) && !scene.hidden(c.id)) this.crop(c);
    const names: [string, number, number][] = [];
    // The longest at the bottom, the player's on top.
    for (const s of [...field.snakes.values()].sort((a, b) => Number(a.seat === me) - Number(b.seat === me) || b.len - a.len)) {
      const art = this.snakes[scene.snakeOf(s.seat) ?? "green"];
      const head = s.body.at(s.shown);
      const r = radiusOf(s.len);
      if (!s.alive) {
        if (s.since < DIZZY_SECONDS && !still) {
          g.globalAlpha = 1 - s.since / DIZZY_SECONDS;
          this.piece(art, DIZZY!, head, s.body.angle, r, true);
          g.globalAlpha = 1;
        }
        continue;
      }
      g.globalAlpha = s.safe > 0 && (still || Math.floor(clock * 7) % 2 === 0) ? 0.45 : 1;
      this.snake(art, s, r, on, hungry(field, s, scene.hidden));
      g.globalAlpha = 1;
      if (on(head.x, head.y, r + 60)) names.push([scene.nameOf(s.seat), head.x, head.y - r - 9]);
    }
    this.hedge(left, top, w, h);
    // SNAKE-24: the same size on every screen, whatever the snake's.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = `bold ${13 * sharp}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
    Object.assign(g, { textAlign: "center", textBaseline: "alphabetic", lineJoin: "round", lineWidth: 4 * sharp, strokeStyle: INK, fillStyle: "#fff" });
    for (const [name, x, y] of names) {
      const at = [(x - left) * scale, (y - top) * scale] as const;
      g.strokeText(name, ...at);
      g.fillText(name, ...at);
    }
    return { x: ((this.camera.x - left) * scale) / sharp, y: ((this.camera.y - top) * scale) / sharp };
  }

  private ground(left: number, top: number, w: number, h: number, scale: number): void {
    const { g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!ready(this.land.ground)) {
      g.fillStyle = "#3f2018";
      g.fillRect(0, 0, w * scale, h * scale);
      return;
    }
    // On whole dots, or there are lines between the tiles.
    const dot = (n: number) => Math.round(n * scale);
    for (let y = Math.floor(top / TILE); y * TILE < top + h; y++) {
      for (let x = Math.floor(left / TILE); x * TILE < left + w; x++) {
        const [x0, y0, x1, y1] = [dot(x * TILE - left), dot(y * TILE - top), dot((x + 1) * TILE - left), dot((y + 1) * TILE - top)];
        g.drawImage(this.land.ground, x0, y0, x1 - x0, y1 - y0);
      }
    }
  }

  private crop(c: Crop): void {
    const img = this.crops[c.kind];
    if (ready(img)) this.g.drawImage(img, c.x - CROP / 2, c.y - CROP / 2, CROP, CROP);
  }

  private snake(art: HTMLImageElement, s: Snake, r: number, on: (x: number, y: number, r: number) => boolean, eating: boolean): void {
    const head = s.shown;
    const tail = head - reachOf(s.len);
    const end = s.body.at(tail);
    if (on(end.x, end.y, r * 3)) {
      const next = s.body.at(tail + r);
      this.piece(art, TAIL!, end, Math.atan2(next.y - end.y, next.x - end.x), r, true, TAIL_OFF);
    }
    // Counted from where the way began, so the pattern stays on the snake.
    const apart = r * APART;
    for (let n = Math.ceil((tail + apart * 0.5) / apart); n * apart < head; n++) {
      const p = s.body.at(n * apart);
      if (on(p.x, p.y, r)) this.piece(art, n % MARKS ? PLAIN! : MARKED!, p, 0, r, false);
    }
    const at = s.body.at(head);
    const back = s.body.at(head - 6);
    this.piece(art, eating ? EATING! : EYES!, at, Math.atan2(at.y - back.y, at.x - back.x), r, true);
  }

  /** One of the six, turned that way; upside down it's flipped, so its eyes and light stay up. */
  private piece(art: HTMLImageElement, which: number, at: Point, angle: number, r: number, turns: boolean, off = 0): void {
    if (!ready(art)) return;
    const { g } = this;
    const size = (2 * r) / BALL;
    if (!turns) return void g.drawImage(art, which * CELL, 0, CELL, CELL, at.x - size / 2, at.y - size / 2, size, size);
    g.save();
    g.translate(at.x, at.y);
    g.rotate(angle);
    if (Math.cos(angle) < 0) g.scale(1, -1);
    g.drawImage(art, which * CELL, 0, CELL, CELL, -size * (0.5 + off), -size / 2, size, size);
    g.restore();
  }

  private hedge(left: number, top: number, w: number, h: number): void {
    const { g } = this;
    const { edge, corner } = this.land;
    if (!ready(edge) || !ready(corner)) return;
    const sides = [top < 12, left + w > S.field - 12, top + h > S.field - 12, left < 12];
    sides.forEach((shows, side) => {
      if (!shows) return;
      g.save();
      // Each side is the top one, turned about the field's middle.
      g.translate(S.field / 2, S.field / 2);
      g.rotate((side * Math.PI) / 2);
      g.translate(-S.field / 2, -S.field / 2);
      for (let x = 0; x < S.field; x += STRETCH) g.drawImage(edge, x, -HEDGE, STRETCH + 0.5, EDGE_HIGH);
      g.restore();
    });
    sides.forEach((_, side) => {
      if (!sides[side] || !sides[(side + 3) % 4]) return;
      g.save();
      g.translate(S.field / 2, S.field / 2);
      g.rotate((side * Math.PI) / 2);
      g.translate(-S.field / 2, -S.field / 2);
      g.drawImage(corner, -HEDGE, -HEDGE, CORNER, CORNER);
      g.restore();
    });
  }
}
