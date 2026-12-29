import { findsAt } from "../shared/chance";
import type { InventoryItem } from "../shared/items";
import type { Tool } from "../shared/tools";
import type { DiceSkill, RealMonth, StageAt } from "../shared/types";
import { findFrom } from "./blessings";
import type { RandomInt } from "./character";

// A go's dice, docs/design/gathering.md (GATHER-4, GATHER-5, GATHER-10), the same for mining
// and foraging. Fishing has its own (fishing.ts). Pure: no I/O.

/** A d100: a whole number from 1 to 100, each equally likely. */
export const rollD100 = (randomInt: RandomInt): number => randomInt(100) + 1;

export interface Go {
  gather: DiceSkill;
  /** The stage being played. */
  at: StageAt;
  /** STAGE-6: the points it takes off. */
  harder: number;
  month: RealMonth;
  level: number;
  /** The one in use. */
  tool: Tool;
}

/**
 * The d100, and what it finds: nothing on a miss; on a hit 1 of one thing (GATHER-9), picked from the stage's pool by a second d100. With only one thing
 * in the pool it isn't rolled. MAGIC-4: Fortune on the tool changes the pool.
 */
export function rollGo(randomInt: RandomInt, { gather, at, harder, month, level, tool }: Go): { d100: number; finds: InventoryItem[] } {
  const d100 = rollD100(randomInt);
  if (d100 < findFrom(gather, month, level, tool.bonus - harder)) return { d100, finds: [] };
  const pool = findsAt(gather, at, tool.fortune).filter((f) => f.percent > 0);
  let left = pool.length > 1 ? rollD100(randomInt) : 1;
  const found = pool.find((f) => (left -= f.percent) <= 0)!;
  return { d100, finds: [{ itemId: found.itemId, quantity: 1 }] };
}
