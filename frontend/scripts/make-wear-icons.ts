// Writes the picture on every wardrobe button and in the Bag (docs/ux/avatar.md AVATAR-21): the farmer wearing it, up close, dressed by the game's own code.
//
// Run from the repo root, after make-avatar.py and make-headwear.py:
//   npx tsx --tsconfig frontend/tsconfig.json frontend/scripts/make-wear-icons.ts
// -> frontend/public/avatar/<slot>/<id>-icon.webp

import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { DEFAULT_AVATAR, type Slot, WARDROBE, wholeAvatar } from "@shared/avatar";
import { FRAME, type Picture, dress, sheetsOf } from "../src/avatarLook";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "avatar");
/** Square, as an item's picture is in the Bag, and three times its size on a button. */
const SIZE = 192;
/** What of the frame shows, by its left, top and width. */
const CLOSE: Record<Slot, [number, number, number]> = {
  haircut: [55, 195, 600],
  beard: [150, 330, 440],
  headwear: [0, 30, 700],
  glasses: [150, 330, 440],
  scarf: [140, 470, 460],
  top: [110, 560, 480],
  bottoms: [110, 700, 480],
  shoes: [170, 780, 400],
};

async function read(name: string): Promise<Picture> {
  const { data, info } = await sharp(path.join(OUT, `${name}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
}

for (const slot of Object.keys(CLOSE) as Slot[]) {
  for (const { id } of WARDROBE[slot]) {
    if (id === "none") continue;
    // Overalls would hide a shirt.
    const plain = slot === "bottoms" || slot === "scarf";
    const look = wholeAvatar({ ...DEFAULT_AVATAR, ...(plain ? { top: "plain-shirt" } : {}), ...(slot === "bottoms" ? {} : { bottoms: "jeans" }), [slot]: id });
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
    await sharp(await whole.png().toBuffer())
      .extract({ left, top, width, height: width })
      .resize(SIZE, SIZE)
      .webp({ quality: 86 })
      .toFile(path.join(OUT, slot, `${id}-icon.webp`));
  }
}
