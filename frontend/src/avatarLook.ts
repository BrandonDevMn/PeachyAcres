import type { Avatar, Headwear } from "@shared/avatar";
import { colorFarmer } from "./avatar";
import { PIECES } from "./avatarPieces";

// Dressing the farmer, docs/ux/avatar.md (AVATAR-9, AVATAR-19, AVATAR-20): every layer laid down once, when the outfit changes, into a
// few finished pieces. Both places that show the farmer use them, and moving them costs the same whatever it wears.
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

/** The farmer's own picture, and the frame round it with room for a hat (scripts/make-headwear.py). */
export const FARMER = { width: 509, height: 899 };
export const FRAME = { width: 700, height: 1040 };
export const FARMER_AT = { x: 96, y: 141 };

export interface Art {
  farmer: Picture;
  parts: Picture;
  pieces: Picture;
  piecesParts: Picture;
  headwear?: { front: Picture; back: Picture; fit: Picture };
  /** The armor's own 48 by 48 picture. */
  armor?: Picture;
}

export interface Dressed {
  /** Standing, the arm as the user painted it, without its eyes. */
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

const HAIR = 160;
const SHADE = 0.72;

const blank = ({ width, height }: { width: number; height: number }): Picture => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
const copy = (p: Picture): Picture => ({ ...p, data: new Uint8ClampedArray(p.data) });

/** Lays one picture on another. With `holes`, its clear pixels go down too. */
export function lay(on: Picture, top: Picture, x = 0, y = 0, holes = false): void {
  for (let row = Math.max(0, -y); row < Math.min(top.height, on.height - y); row++) {
    for (let col = Math.max(0, -x); col < Math.min(top.width, on.width - x); col++) {
      const from = (row * top.width + col) * 4;
      if (!holes && top.data[from + 3]! < 128) continue;
      const to = ((row + y) * on.width + col + x) * 4;
      for (let n = 0; n < 4; n++) on.data[to + n] = top.data[from + n]!;
    }
  }
}

/** Part of a sheet, as its own picture. */
export function cut(sheet: Picture, x: number, y: number, width: number, height: number): Picture {
  const out = blank({ width, height });
  for (let row = 0; row < height; row++) out.data.set(sheet.data.subarray(((row + y) * sheet.width + x) * 4, ((row + y) * sheet.width + x + width) * 4), row * width * 4);
  return out;
}

/** Hides and shades what the headwear covers: the fit's red and green, on the frame. */
function under({ picture, x, y }: Placed, fit: Picture, front: Picture): Picture {
  const out = copy(picture);
  for (let row = 0; row < out.height; row++) {
    for (let col = 0; col < out.width; col++) {
      const i = (row * out.width + col) * 4;
      const f = ((row + y) * fit.width + col + x) * 4;
      if (fit.data[f]! > 127 || front.data[f + 3]! > 127) out.data[i + 3] = 0;
      else if (fit.data[f + 1]! > 127) for (let n = 0; n < 3; n++) out.data[i + n] = out.data[i + n]! * SHADE;
    }
  }
  return out;
}

/** Where armor sits on the farmer: its sides, its middle (nearer the far side, as the farmer is turned), its top and its bottom. */
const ARMOR = { left: 58, middle: 268, right: 440, top: 352, bottom: 612 };
/** The near shoulder's share of the armor's picture. */
const SHOULDER = { across: 0.29, down: 0.56 };

/** The chin and the hair stay in front of the armor. */
const isHead = (x: number, y: number) => y < 364 && !(y > 345 && (x < 150 || x > 330));

/** An armor's picture fitted on the farmer, and its near shoulder alone. Every armor's picture has the same shape. */
export function fitArmor(armor: Picture, farmer: Picture): { all: Picture; shoulder: Picture } {
  let [x0, x1, y0, y1] = [armor.width, 0, armor.height, 0];
  for (let i = 0; i < armor.width * armor.height; i++) {
    if (armor.data[i * 4 + 3]! < 128) continue;
    const [x, y] = [i % armor.width, Math.floor(i / armor.width)];
    [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x + 1), Math.min(y0, y), Math.max(y1, y + 1)];
  }
  const [all, shoulder] = [blank(FARMER), blank(FARMER)];
  const { left, middle, right, top, bottom } = ARMOR;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const to = (y * FARMER.width + x) * 4;
      if (isHead(x, y) && farmer.data[to + 3]! > 127) continue;
      const across = x < middle ? ((x - left) / (middle - left)) * 0.5 : 0.5 + ((x - middle) / (right - middle)) * 0.5;
      const down = (y - top) / (bottom - top);
      const from = ((y0 + Math.floor(down * (y1 - y0))) * armor.width + x0 + Math.floor(across * (x1 - x0))) * 4;
      if (!(armor.data[from + 3]! > 127)) continue;
      const targets = across < SHOULDER.across && down < SHOULDER.down ? [all, shoulder] : [all];
      for (const target of targets) for (let n = 0; n < 4; n++) target.data[to + n] = armor.data[from + n]!;
    }
  }
  return { all, shoulder };
}

export function dress(art: Art, avatar: Avatar, kind: Headwear["kind"]): Dressed {
  const farmer: Picture = { ...art.farmer, data: colorFarmer(art.farmer.data, art.parts.data, avatar) };
  const sheet: Picture = { ...art.pieces, data: colorFarmer(art.pieces.data, art.piecesParts.data, avatar) };
  const piece = (name: keyof typeof PIECES) => cut(sheet, PIECES[name].sheet, 0, PIECES[name].width, PIECES[name].height);
  const placed = (name: keyof typeof PIECES): Placed => ({ picture: piece(name), x: PIECES[name].x + FARMER_AT.x, y: PIECES[name].y + FARMER_AT.y });

  lay(farmer, piece("face"), PIECES.face.x, PIECES.face.y, true);
  // A mask replaces the head: whatever hair hangs below it goes too.
  if (kind === "mask") for (let i = 0; i < art.parts.data.length; i += 4) if (art.parts.data[i] === HAIR) farmer.data[i + 3] = 0;
  const bare = copy(farmer);
  lay(bare, piece("side"), PIECES.side.x, PIECES.side.y, true);

  const { headwear } = art;
  const armor = art.armor ? fitArmor(art.armor, farmer) : null;
  const onFrame = (figure: Picture): Picture => {
    if (armor) lay(figure, armor.all);
    const frame = blank(FRAME);
    if (headwear) lay(frame, headwear.back);
    const at = { picture: figure, ...FARMER_AT };
    lay(frame, headwear ? under(at, headwear.fit, headwear.front) : figure, FARMER_AT.x, FARMER_AT.y);
    if (headwear) lay(frame, headwear.front);
    return frame;
  };
  const over = (p: Placed): Placed => (headwear ? { ...p, picture: under(p, headwear.fit, headwear.front) } : p);

  let shoulder: Picture | null = null;
  if (armor) {
    shoulder = blank(FRAME);
    const at = over({ picture: armor.shoulder, ...FARMER_AT });
    lay(shoulder, at.picture, at.x, at.y);
  }
  return {
    still: onFrame(farmer),
    moving: onFrame(bare),
    sleeve: placed("sleeve"),
    forearm: placed("forearm"),
    shoulder,
    eyes: kind === "mask" ? null : over(placed("eyes")),
    lids: kind === "mask" ? null : over(placed("lids")),
  };
}
