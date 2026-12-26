import { type Avatar, type ColorOf, type Shades, type Slot, type Wearable, colorOf, worn } from "@shared/avatar";
import { type CODE, tint } from "./avatar";
import { FITS } from "./avatarFits";
import { PIECES, type Piece } from "./avatarPieces";

// Dressing the farmer, docs/ux/avatar.md (AVATAR-9, AVATAR-19 to AVATAR-21): every layer laid down once, when the outfit changes, into a
// few finished pieces. Every place that shows an avatar uses them, and moving them costs the same whatever it wears.
// Pictures here are plain RGBA pixels with no half-clear ones, so nothing needs a canvas until it's shown.

export interface Picture {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}
/** A picture and where it goes on the frame. */
export interface Placed {
  picture: Picture;
  x: number;
  y: number;
}

/** What every piece is placed on, with room for a tall hat. The farmer without one is the lower 899 rows (scripts/make-avatar.py). */
export const FRAME = { width: 720, height: 1180 };

export interface Dressed {
  /** Standing, the arm as it was painted, without its eyes. */
  still: Picture;
  /** The same without the near arm. */
  moving: Picture;
  sleeve: Placed;
  forearm: Placed;
  /** The near shoulder of the armor, over the arm. */
  shoulder: Picture | null;
  /** None behind a mask. */
  eyes: Placed | null;
  lids: Placed | null;
}

const SHADE = 0.72;

const blank = ({ width, height }: { width: number; height: number }): Picture => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });

/** Lays one picture's solid pixels on another. */
export function lay(on: Picture, { picture: top, x, y }: Placed): void {
  for (let row = Math.max(0, -y); row < Math.min(top.height, on.height - y); row++) {
    for (let col = Math.max(0, -x); col < Math.min(top.width, on.width - x); col++) {
      const from = (row * top.width + col) * 4;
      if (top.data[from + 3]! < 128) continue;
      const to = ((row + y) * on.width + col + x) * 4;
      for (let n = 0; n < 4; n++) on.data[to + n] = top.data[from + n]!;
    }
  }
}

/** One of a sheet's pieces, as its own picture. */
export function cut(sheet: Picture, [at, x, y, width, height]: Piece): Placed {
  const out = blank({ width, height });
  for (let row = 0; row < height; row++) out.data.set(sheet.data.subarray((row * sheet.width + at) * 4, (row * sheet.width + at + width) * 4), row * width * 4);
  return { picture: out, x, y };
}

/** Hides and shades what headwear covers: the fit's red and green, on the frame. */
function under({ picture, x, y }: Placed, fit: Picture | null, covers: Picture | null): Picture {
  const out = { ...picture, data: new Uint8ClampedArray(picture.data) };
  for (let row = 0; row < out.height; row++) {
    for (let col = 0; col < out.width; col++) {
      const i = (row * out.width + col) * 4;
      const f = ((row + y) * FRAME.width + col + x) * 4;
      if ((fit && fit.data[f]! > 127) || (covers && covers.data[f + 3]! > 127)) out.data[i + 3] = 0;
      else if (fit && fit.data[f + 1]! > 127) for (let n = 0; n < 3; n++) out.data[i + n] = out.data[i + n]! * SHADE;
    }
  }
  return out;
}

/** Where armor sits on the frame: its sides, its middle (nearer the far side, as the farmer is turned), its top and its bottom. */
const ARMOR = { left: 164, middle: 374, right: 546, top: 633, bottom: 893 };
/** The near shoulder's share of the armor's picture. */
const SHOULDER = { across: 0.29, down: 0.56 };

/** An armor's picture fitted on the frame, and its near shoulder alone. Every armor's picture has the same shape. */
export function fitArmor(armor: Picture): { all: Placed; shoulder: Placed } {
  let [x0, x1, y0, y1] = [armor.width, 0, armor.height, 0];
  for (let i = 0; i < armor.width * armor.height; i++) {
    if (armor.data[i * 4 + 3]! < 128) continue;
    const [x, y] = [i % armor.width, Math.floor(i / armor.width)];
    [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x + 1), Math.min(y0, y), Math.max(y1, y + 1)];
  }
  const { left, middle, right, top, bottom } = ARMOR;
  const size = { width: right - left, height: bottom - top };
  const [all, shoulder] = [blank(size), blank(size)];
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const turn = middle - left;
      const across = x < turn ? (x / turn) * 0.5 : 0.5 + ((x - turn) / (right - middle)) * 0.5;
      const down = y / size.height;
      const from = ((y0 + Math.floor(down * (y1 - y0))) * armor.width + x0 + Math.floor(across * (x1 - x0))) * 4;
      if (!(armor.data[from + 3]! > 127)) continue;
      for (const target of across < SHOULDER.across && down < SHOULDER.down ? [all, shoulder] : [all])
        for (let n = 0; n < 4; n++) target.data[(y * size.width + x) * 4 + n] = armor.data[from + n]!;
    }
  }
  return { all: { picture: all, x: left, y: top }, shoulder: { picture: shoulder, x: left, y: top } };
}

/** The slots that are cut into pieces with colors, and what takes which. */
const COLORED: Partial<Record<Slot, [keyof typeof CODE, ColorOf][]>> = {
  haircut: [["skin", "skin"], ["hair", "hair"]],
  beard: [["skin", "skin"], ["beard", "beardColor"]],
  headwear: [["own", "headwearColor"]],
  glasses: [["own", "glassesColor"]],
  scarf: [["own", "scarfColor"]],
  top: [["skin", "skin"], ["own", "topColor"]],
  bottoms: [["own", "bottomsColor"]],
  shoes: [["own", "shoesColor"]],
};
const BODY = "body/farmer";
export const FIT = "-fit";
export const PARTS = "-parts";

const artOf = (slot: Slot, avatar: Avatar): string => `${slot}/${avatar[slot]}`;
/** Drawn alone, so its picture has its own paint: only another color needs the second sheet (AVATAR-30). */
const PAINTED: readonly Slot[] = ["headwear", "glasses"];
const asPainted = (slot: Slot, avatar: Avatar): boolean => (slot === "headwear" || slot === "glasses") && avatar[`${slot}Color`] === worn(slot, avatar[slot]).color;

/** The sheets an outfit is made of, by name (`top/raincoat`, and with PARTS or FIT after it), and their sizes. */
export function sheetsOf(avatar: Avatar): Map<string, { width: number; height: number }> {
  const all = new Map<string, { width: number; height: number }>();
  const mask = worn("headwear", avatar.headwear).kind === "mask";
  const add = (key: string, colored: boolean) => {
    const { width, height } = (PIECES[key] ?? FITS[key])!;
    all.set(key, { width, height });
    if (colored) all.set(key + PARTS, { width, height });
  };
  add(BODY, true);
  for (const slot of ["haircut", "beard", "headwear", "glasses", "scarf", "top", "bottoms", "shoes"] as const) {
    if (avatar[slot] === "none" || (mask && ["haircut", "beard", "glasses"].includes(slot))) continue;
    add(artOf(slot, avatar), slot in COLORED && !asPainted(slot, avatar));
  }
  const { kind } = worn("headwear", avatar.headwear);
  if (kind === "hat" || kind === "mask") all.set(`headwear/${avatar.headwear}${FIT}`, FRAME);
  return all;
}

/** `get` gives a sheet by the name sheetsOf has for it; `armor` is the armor's own 48 by 48 picture. */
export function dress(avatar: Avatar, get: (sheet: string) => Picture, armor: Picture | null): Dressed {
  const colored = (key: string, colors: [keyof typeof CODE, ColorOf][], painted = false): Picture => {
    const sheet = get(key);
    const shades = Object.fromEntries(colors.map(([code, field]) => [code, colorOf(field, avatar[field]).shades])) as Partial<Record<keyof typeof CODE, Shades>>;
    return { ...sheet, data: tint(sheet.data, get(key + PARTS).data, shades, painted) };
  };
  /** The pieces of what's worn in a slot, or null with nothing. */
  const pieces = (slot: Slot): Record<string, Placed> | null => {
    if (avatar[slot] === "none") return null;
    const key = artOf(slot, avatar);
    const sheet = asPainted(slot, avatar) ? get(key) : colored(key, COLORED[slot]!, PAINTED.includes(slot));
    return Object.fromEntries(Object.entries((PIECES[key] ?? FITS[key])!.pieces).map(([name, piece]) => [name, cut(sheet, piece)]));
  };
  const body = colored(BODY, [["skin", "skin"], ["eyes", "eyes"]]);
  const own = (name: string) => cut(body, PIECES[BODY]!.pieces[name]!);

  const wear: Wearable = worn("headwear", avatar.headwear);
  const mask = wear.kind === "mask";
  const [headwear, top, bottoms, shoes, scarf] = [pieces("headwear"), pieces("top")!, pieces("bottoms")!, pieces("shoes")!, pieces("scarf")];
  const [head, beard, glasses] = mask ? [null, null, null] : [pieces("haircut")!, pieces("beard"), pieces("glasses")];
  const fit = headwear && wear.kind !== "over" ? get(`headwear/${avatar.headwear}${FIT}`) : null;
  const mail = armor && fitArmor(armor);
  const trousers = worn("bottoms", avatar.bottoms);
  const bootsOver = worn("shoes", avatar.shoes).tall && !trousers.skirt;

  // What's in front of the face: nothing of it may show through.
  const covers = blank(FRAME);
  if (glasses) lay(covers, glasses.front!);
  if (headwear) lay(covers, headwear.front!);

  const figure = (arm: boolean): Picture => {
    const on = blank(FRAME);
    const put = (p: Placed | null | undefined) => p && lay(on, p);
    put(own(trousers.long ? "ankles" : "legs"));
    if (!bootsOver) put(shoes.shoes);
    if (!trousers.bib) put(bottoms.bottoms);
    if (bootsOver) put(shoes.shoes);
    put(own("neck"));
    put(top.bare);
    if (trousers.bib) put(bottoms.bottoms);
    // Overalls end above the boots, so tall ones go over them too.
    if (trousers.bib && bootsOver) put(shoes.shoes);
    if (arm) put(top.arm);
    put(mail?.all);
    put(scarf?.front);
    put(head?.head);
    put(beard?.beard);
    put(glasses?.front);
    const frame = blank(FRAME);
    if (headwear?.back) lay(frame, headwear.back);
    lay(frame, { picture: fit ? under({ picture: on, x: 0, y: 0 }, fit, null) : on, x: 0, y: 0 });
    if (headwear) lay(frame, headwear.front!);
    return frame;
  };
  const behind = (p: Placed): Placed => ({ ...p, picture: under(p, fit, covers) });

  let shoulder: Picture | null = null;
  if (mail) {
    shoulder = blank(FRAME);
    lay(shoulder, behind(mail.shoulder));
  }
  return {
    still: figure(true),
    moving: figure(false),
    sleeve: top.sleeve!,
    forearm: top.forearm!,
    shoulder,
    eyes: mask ? null : behind(own("eyes")),
    lids: mask ? null : behind(own("lids")),
  };
}
