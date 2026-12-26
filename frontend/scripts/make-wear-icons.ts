// Writes the picture on every wardrobe button (docs/ux/avatar.md AVATAR-21): the farmer wearing it, up close, dressed by the game's own code.
//
// Run from the repo root, after make-avatar.py and make-headwear.py:
//   npx tsx --tsconfig frontend/tsconfig.json frontend/scripts/make-wear-icons.ts
// -> frontend/public/avatar/<slot>/<id>-icon.webp

import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { type Avatar, type ColorOf, DEFAULT_AVATAR, type Slot, WARDROBE } from "@shared/avatar";
import { FRAME, type Picture, dress, sheetsOf } from "../src/avatarLook";
import { TOWN_LOOKS } from "../src/townLooks";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "avatar");
/** The button's picture is 64 by 52; three times that is sharp on a phone. */
const SIZE = { width: 192, height: 156 };
/** What of the frame shows, by its left, top and width. */
const CLOSE: Record<Slot, [number, number, number]> = {
  haircut: [60, 235, 560],
  beard: [150, 370, 400],
  headwear: [0, 60, 680],
  glasses: [150, 370, 400],
  scarf: [140, 520, 440],
  top: [110, 590, 480],
  bottoms: [110, 770, 480],
  shoes: [150, 960, 420],
};
const COLOR: Partial<Record<Slot, ColorOf>> = { top: "topColor", bottoms: "bottomsColor", shoes: "shoesColor", scarf: "scarfColor" };

async function read(name: string): Promise<Picture> {
  const { data, info } = await sharp(path.join(OUT, `${name}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
}

for (const slot of Object.keys(CLOSE) as Slot[]) {
  for (const { id } of WARDROBE[slot]) {
    if (id === "none") continue;
    // In the color of whoever in town wears it. Overalls would hide a shirt.
    const wearer = Object.values(TOWN_LOOKS).find((look) => look[slot] === id);
    const color = COLOR[slot];
    const look: Avatar = {
      ...DEFAULT_AVATAR,
      ...(slot === "bottoms" ? { top: "plain-shirt", topColor: "cream" } : { bottoms: "jeans" }),
      ...(slot === "scarf" ? { top: "plain-shirt", topColor: "cream" } : {}),
      [slot]: id,
      ...(color && wearer ? { [color]: wearer[color] } : {}),
    };
    const sheets = new Map<string, Picture>();
    for (const name of sheetsOf(look).keys()) sheets.set(name, await read(name));
    const { still, eyes } = dress(look, (name) => sheets.get(name)!, null);
    const whole = sharp({ create: { ...FRAME, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(
      ([{ picture: still, x: 0, y: 0 }, ...(eyes ? [eyes] : [])]).map(({ picture, x, y }) => ({
        input: Buffer.from(picture.data),
        raw: { width: picture.width, height: picture.height, channels: 4 as const },
        left: x,
        top: y,
      })),
    );
    const [left, top, width] = CLOSE[slot];
    const height = Math.min(Math.round((width * SIZE.height) / SIZE.width), FRAME.height - top);
    await sharp(await whole.png().toBuffer())
      .extract({ left, top, width, height })
      .resize(SIZE.width, Math.round((SIZE.width * height) / width))
      .webp({ quality: 86 })
      .toFile(path.join(OUT, slot, `${id}-icon.webp`));
  }
}
