/** A fair whole number from 0 to n - 1, from the phone's own randomness (docs/ux/misc.md, docs/design/casino.md). */
export function randomBelow(n: number): number {
  const limit = Math.floor(2 ** 32 / n) * n;
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box);
  while (box[0]! >= limit); // the leftover numbers would favour the low ones
  return box[0]! % n;
}
