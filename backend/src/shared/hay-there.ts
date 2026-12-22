import { balance } from "./balance";

// Hay There's numbers that both sides use, docs/design/hay-there.md (HAY-4, HAY-5, HAY-7).

const H = balance.hayThere;

/** How many times it has got harder after this many bales, up to the hardest. */
const level = (bales: number) => Math.min(Math.floor(bales / H.harderEvery), H.hardestAfter);

/** How fast the bales come, in points a second. */
export const speedAt = (bales: number) => H.speed + H.speedStep * level(bales);
/** How tall the gap in the bale after `bales` passed is, in points. */
export const gapAt = (bales: number) => H.gap - H.gapStep * level(bales);

export const goldFor = (bales: number) => Math.floor(bales / H.balesPerGold);

/** The most bales a run could have passed in this time: at top speed all the way, and one to spare. */
export const mostBales = (ms: number) => Math.floor(((Math.max(0, ms) / 1000) * speedAt(Infinity)) / H.apart) + 1;
