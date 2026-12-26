import type { RandomInt } from "./character";

// Guild codes, docs/design/guilds.md (GUILD-4). Pure: no I/O.

/** Capitals and digits without the look-alikes 0, O, 1, I and L. */
export const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LENGTH = 8;

/** A fresh code, as stored: 8 characters, about 850 billion of them. */
export const guildCode = (randomInt: RandomInt): string => Array.from({ length: LENGTH }, () => LETTERS[randomInt(LETTERS.length)]!).join("");

/** As the player sees it: "ABCD-EFGH". */
export const shownCode = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;

/** What a player typed or pasted, as stored; null if it can't be a code. */
export function readCode(typed: unknown): string | null {
  if (typeof typed !== "string") return null;
  const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length === LENGTH ? code : null;
}
