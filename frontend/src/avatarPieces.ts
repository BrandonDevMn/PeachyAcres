// Written by scripts/make-avatar.py: where each moving piece is on its sheet, and where it goes on the farmer's picture.

export const PIECE_SHEET = { width: 940, height: 336 };
export const PIECES = {
  side: { sheet: 0, x: 1, y: 377, width: 232, height: 336 },
  face: { sheet: 232, x: 253, y: 204, width: 133, height: 76 },
  sleeve: { sheet: 365, x: 17, y: 381, width: 173, height: 204 },
  forearm: { sheet: 538, x: 5, y: 524, width: 150, height: 185 },
  eyes: { sheet: 688, x: 255, y: 206, width: 129, height: 72 },
  lids: { sheet: 817, x: 260, y: 230, width: 123, height: 39 },
} as const;
