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
 * The d100, and everything it finds: nothing on a miss; on a hit 1 of the main item, and 1
 * of each other open find whose own d100 rolls high enough (GATHER-9). One at 100% always comes, so it isn't rolled.
 * MAGIC-4: Fortune on the tool adds to each one's own chance.
 */
export function rollGo(randomInt: RandomInt, { gather, at, harder, month, level, tool }: Go): { d100: number; finds: InventoryItem[] } {
  const d100 = rollD100(randomInt);
  if (d100 < findFrom(gather, month, level, tool.bonus - harder)) return { d100, finds: [] };
  const finds = findsAt(gather, at)
    .filter((d) => d.open && (d.percent === 100 || rollD100(randomInt) > 100 - d.percent - tool.fortune))
    .map((d) => ({ itemId: d.itemId, quantity: 1 }));
  return { d100, finds };
}
