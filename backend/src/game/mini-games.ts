import type { FishId, Rarity } from "../shared/fish";
import type { InventoryItem } from "../shared/items";
import type { MiniFind } from "../shared/types";

// A mini game's round, docs/design/mini-games.md. Pure: no I/O. The dice are a go's own (gather.ts, fishing.ts).

type ItemId = InventoryItem["itemId"];
/** One thing the server rolled for a round: a fish has its rarity. */
export type RolledFind = { go: number; itemId: ItemId; rarity?: Rarity };

/** MINI-8: what the phone is told as a round starts: a fish is only a bite. */
export const toldAtStart = (finds: readonly RolledFind[]): MiniFind[] => finds.map(({ go, itemId, rarity }) => (rarity ? { go } : { go, itemId }));

/** MINI-5: the finds a phone says were earned, or null when it names one that isn't there, or one twice. */
export function earned(finds: readonly RolledFind[], kept: unknown): RolledFind[] | null {
  if (!Array.isArray(kept) || new Set(kept).size !== kept.length) return null;
  const mine = kept.map((k) => (Number.isInteger(k) ? finds[k as number] : undefined));
  return mine.every((f) => f !== undefined) ? mine : null;
}

/** The same, as items to put in the Bag. */
export function together(finds: readonly RolledFind[]): InventoryItem[] {
  const n = new Map<ItemId, number>();
  for (const f of finds) n.set(f.itemId, (n.get(f.itemId) ?? 0) + 1);
  return [...n].map(([itemId, quantity]) => ({ itemId, quantity }));
}

/** MINI-6: how many goes brought something. */
export const goesKept = (finds: readonly RolledFind[]): number => new Set(finds.map((f) => f.go)).size;

export const isFishFind = (f: RolledFind): f is RolledFind & { itemId: FishId; rarity: Rarity } => f.rarity !== undefined;
