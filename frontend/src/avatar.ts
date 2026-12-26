import type { Shades } from "@shared/avatar";

// Coloring the avatar's pieces, docs/ux/avatar.md (AVATAR-9): a sheet's picture, and a second one that says what each pixel is.
// parts (scripts/make-avatar.py): red is what it is (CODE, 0 for nothing), green how light it is, blue how much of the pixel is that
// color, the rest being the outline already in the picture.

export const CODE = { skin: 40, hair: 80, beard: 120, eyes: 160, own: 200 } as const;
/** Where a color's main shade sits between its shadow (0) and its light (1). */
const MAIN_AT = 0.6;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** 256 colors from the shadow, through the main one, to the light. */
function ramp(shades: Shades): number[][] {
  const [shadow, main, light] = shades.map(rgb) as [number[], number[], number[]];
  return Array.from({ length: 256 }, (_, i) => {
    const t = i / 255;
    const [from, to, way] = t < MAIN_AT ? [shadow, main, t / MAIN_AT] : [main, light, (t - MAIN_AT) / (1 - MAIN_AT)];
    return from.map((v, n) => v + (to[n]! - v) * way);
  });
}

/** What's beside every color: scripts/make-avatar.py OUTLINE. */
const OUTLINE = [66, 28, 4];

/** A sheet's pixels in a player's colors. Both pictures are RGBA and the same size; neither is changed. `painted`: the picture has its own colors under it. */
export function tint(picture: Uint8ClampedArray, parts: Uint8ClampedArray, shades: Partial<Record<keyof typeof CODE, Shades>>, painted = false): Uint8ClampedArray<ArrayBuffer> {
  const ramps = new Map(Object.entries(shades).map(([part, s]) => [CODE[part as keyof typeof CODE] / 40, ramp(s)]));
  const out = new Uint8ClampedArray(picture);
  for (let i = 0; i < out.length; i += 4) {
    const colors = parts[i]! && ramps.get(Math.round(parts[i]! / 40));
    if (!colors) continue;
    const color = colors[parts[i + 1]!]!;
    const share = parts[i + 2]! / 255;
    for (let n = 0; n < 3; n++) out[i + n] = (painted ? OUTLINE[n]! : out[i + n]!) * (1 - share) + color[n]! * share;
  }
  return out;
}
