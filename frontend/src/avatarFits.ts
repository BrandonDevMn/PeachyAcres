import type { Piece } from "./avatarPieces";

// Written by scripts/make-headwear.py, in the same way as avatarPieces.ts.

export const FITS: Record<string, { width: number; height: number; pieces: Record<string, Piece> }> = {
  "headwear/straw-hat": { width: 962, height: 348, pieces: { front: [0, 19, 199, 619, 348], back: [619, 293, 405, 343, 122] } },
  "headwear/rain-hat": { width: 677, height: 412, pieces: { front: [0, 51, 193, 550, 412], back: [550, 474, 389, 127, 57] } },
  "headwear/flower-hat": { width: 822, height: 382, pieces: { front: [0, 29, 170, 614, 382], back: [614, 449, 357, 208, 114] } },
  "headwear/sun-hat": { width: 822, height: 382, pieces: { front: [0, 29, 170, 614, 382], back: [614, 449, 357, 208, 114] } },
  "headwear/wizard-hat": { width: 774, height: 501, pieces: { front: [0, 0, 19, 639, 501], back: [639, 494, 381, 135, 87] } },
  "headwear/aviator-cap": { width: 611, height: 461, pieces: { front: [0, 89, 184, 492, 461], back: [492, 456, 433, 119, 172] } },
  "headwear/captains-cap": { width: 459, height: 317, pieces: { front: [0, 106, 181, 459, 317] } },
  "headwear/goggles": { width: 375, height: 173, pieces: { front: [0, 158, 317, 375, 173] } },
  "headwear/jack-o-lantern": { width: 478, height: 476, pieces: { front: [0, 111, 212, 478, 476] } },
  "glasses/round-glasses": { width: 245, height: 110, pieces: { front: [0, 269, 474, 245, 110] } },
  "scarf/scarf": { width: 287, height: 233, pieces: { front: [0, 220, 602, 287, 233] } },
};
