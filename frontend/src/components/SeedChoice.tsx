import { type Crop, cropsFor } from "@shared/crops";
import { type InventoryItem, itemName } from "@shared/items";
import type { Month } from "@shared/types";
import { itemIcon } from "../icons";
import { sheetList } from "./Sheet";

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
      <ul aria-label="Seeds" className={`${sheetList} self-stretch`}>
        {crops.map(({ crop, seeds, says }) => (
          <li key={crop.id} className="shrink-0">
            <button
              type="button"
              aria-label={says ? `${crop.name}, ${says}` : crop.name}
              disabled={busy || seeds === 0}
              onClick={() => onPick(crop)}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg border-4 bg-card p-2 text-left ${seeds === 0 ? "border-peach-100" : "border-orchard"}`}
            >
              <img src={itemIcon(crop.seed)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-md bg-peach-100" />
              <span className="min-w-0">
                <span className="block font-rounded font-bold">{crop.name}</span>
                {says && <span className="block text-sm text-bark/80">{says}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {crops.some((c) => c.seeds === 0) && (
        <button type="button" onClick={onBuy} className="shrink-0 min-h-11 min-w-11 w-full rounded-xl border-2 border-peach-600 px-6 font-semibold text-peach-600">
          Buy seeds from Petunia
        </button>
      )}
    </>
  );
}
