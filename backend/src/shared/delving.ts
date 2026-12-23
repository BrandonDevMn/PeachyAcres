import { balance } from "./balance";

// Delving, docs/design/delving.md. Shared with the frontend for the place and what a level holds; the server decides.

const D = balance.delving;

/** DELVE-1: the dungeon, with the user's name and picture. */
export const DUNGEON = { id: "mosslantern-depths", name: "Mosslantern Depths", picture: "delving" } as const;

/** DELVE-4: every fifth level holds a stronger monster. */
export const isStrong = (level: number): boolean => level % D.strongEvery === 0;

/** DELVE-4: the health of the monster at a level, from 1. */
export const monsterHealth = (level: number): number => (D.healthBase + D.healthPerLevel * level) * (isStrong(level) ? D.strongTimes : 1);
