import { balance } from "@shared/balance";
import { readPhone, writePhone } from "../phoneStore";

// What a round scores, and the best one, docs/design/mini-games.md (MINI-4, MINI-16). Kept on the phone: nothing depends on it.

const S = balance.miniGames.score;
export type MiniGameId = "tug-of-war" | "dig-site" | "chop-chop";

/** One fish landed, this many seconds into its fight. */
export const fishScore = (took: number): number => S.fish + S.second * Math.max(0, Math.floor(balance.miniGames.tug.seconds - took));
/** The swings left count once everything's found. */
export const digScore = (found: number, of: number, swings: number): number => S.find * found + (found === of ? S.swing * swings : 0);
/** The seconds left count once the tree is down. */
export const chopScore = (chops: number, hives: number, down: boolean, seconds: number): number => S.chop * chops + S.hive * hives + (down ? S.second * Math.max(0, Math.floor(seconds)) : 0);

export const bestKey = (game: MiniGameId, farmer: string) => `peachy-best:${game}:${farmer.toLowerCase()}`;
export const bestOf = (game: MiniGameId, farmer: string): number => readPhone<number>(bestKey(game, farmer)) ?? 0;
/** Keeps a round's score when it's the best yet, and says whether it was. */
export function keepBest(game: MiniGameId, farmer: string, score: number): boolean {
  if (score <= bestOf(game, farmer)) return false;
  writePhone(bestKey(game, farmer), score);
  return true;
}
