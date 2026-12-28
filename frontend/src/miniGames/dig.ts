import { balance } from "@shared/balance";

// Dig Site's rock, docs/design/mini-games.md (MINI-9): pure functions. It runs on the phone (MINI-2).

export const { side: SIDE, swings: SWINGS } = balance.miniGames.dig;
/** Cracks that open a tile. */
export const OPEN = 3;

export interface Dig {
  /** Each tile's cracks, row by row. */
  cracks: readonly number[];
  /** Which find lies under each tile, or null. */
  under: readonly (number | null)[];
  swings: number;
}

/** Every find gets a tile of its own. */
export function newDig(finds: number, random: () => number): Dig {
  const under: (number | null)[] = Array.from({ length: SIDE * SIDE }, () => null);
  for (let find = 0; find < finds; find++) {
    const free = under.flatMap((u, i) => (u === null ? [i] : []));
    under[free[Math.floor(random() * free.length)]!] = find;
  }
  return { cracks: under.map(() => 0), under, swings: SWINGS };
}

/** The tiles beside one, not across corners. */
export const beside = (tile: number): number[] => {
  const [row, column] = [Math.floor(tile / SIDE), tile % SIDE];
  return [
    [row - 1, column],
    [row + 1, column],
    [row, column - 1],
    [row, column + 1],
  ].flatMap(([r, c]) => (r! >= 0 && r! < SIDE && c! >= 0 && c! < SIDE ? [r! * SIDE + c!] : []));
};

/** Two cracks where it lands and one beside it. An open tile isn't worth a swing, so it takes none. */
export function hit(d: Dig, tile: number): Dig {
  if (d.swings === 0 || d.cracks[tile]! >= OPEN) return d;
  const near = beside(tile);
  return { ...d, swings: d.swings - 1, cracks: d.cracks.map((n, i) => Math.min(OPEN, n + (i === tile ? 2 : near.includes(i) ? 1 : 0))) };
}

/** The finds uncovered. */
export const uncovered = (d: Dig): number[] => d.under.flatMap((find, i) => (find !== null && d.cracks[i]! >= OPEN ? [find] : []));
/** Something glints through the cracks. */
export const glints = (d: Dig, tile: number): boolean => d.under[tile] !== null && d.cracks[tile]! > 0 && d.cracks[tile]! < OPEN;
export const digOver = (d: Dig): boolean => d.swings === 0 || uncovered(d).length === d.under.filter((u) => u !== null).length;
