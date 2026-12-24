import { type Crop, cropsFor } from "@shared/crops";
import { type InventoryItem, itemName } from "@shared/items";
import type { Month } from "@shared/types";
import Inventory from "./Inventory";

/** How many of a crop's seeds are in the Bag. */
export const seedsOf = (crop: Crop, items: readonly InventoryItem[]) => items.find((i) => i.itemId === crop.seed)?.quantity ?? 0;

// FARMUI-13, FARMUI-14: "What do you want to plant?": each crop of the season with its seeds. A tap plants it.
export default function SeedChoice({
  month,
  items,
  busy,
  line,
  onPick,
  onBuy,
}: {
  month: Month;
  /** The Bag; null when it couldn't be read, and then the server decides. */
  items: readonly InventoryItem[] | null;
  busy: boolean;
  /** What tapping would do, for a crop with this many seeds. */
  line: (seeds: number) => string;
  onPick: (crop: Crop) => void;
  onBuy: () => void;
}) {
  const crops = cropsFor(month).map((crop) => {
    const seeds = items && seedsOf(crop, items);
    return { crop, seeds, says: seeds === null ? null : seeds === 0 ? `You need ${itemName(crop.seed)}.` : line(seeds) };
  });
  return (
    <>
      <div className="flex min-h-0 self-stretch *:flex-1">
        <Inventory
          label="Seeds"
          view="list"
          busy={busy}
          items={crops.map(({ crop, seeds }) => ({ itemId: crop.seed, quantity: seeds ?? 0 }))}
          onPick={(item) => onPick(crops.find((c) => c.crop.seed === item.itemId)!.crop)}
          words={(item) => {
            const { crop, seeds, says } = crops.find((c) => c.crop.seed === item.itemId)!;
            return { name: crop.name, line: says ?? "", why: seeds === 0 ? says : null, label: says ? `${crop.name}, ${says}` : crop.name };
          }}
        />
      </div>
      {crops.some((c) => c.seeds === 0) && (
        <button type="button" onClick={onBuy} className="shrink-0 min-h-11 min-w-11 w-full rounded-xl border-2 border-peach-600 px-6 font-semibold text-peach-600">
          Buy seeds from Petunia
        </button>
      )}
    </>
  );
}
