import { type InventoryItem, type ItemId, itemName } from "@shared/items";
import { itemIcon } from "../icons";

/** CRAFTUI-7, CRAFTUI-8: which fish or wood goes in, when there's more than one kind to choose from. */
export default function FishChoice({ choices, pick, items, what = "fish", onPick }: { choices: readonly ItemId[]; pick: ItemId | undefined; items: readonly InventoryItem[]; what?: "fish" | "wood"; onPick: (id: ItemId) => void }) {
  if (choices.length < 2) return null;
  return (
    <div role="radiogroup" aria-label={`Which ${what}?`} className="flex w-full shrink-0 flex-wrap justify-center gap-2">
      {choices.map((id) => (
        <button key={id} type="button" role="radio" aria-checked={id === pick} onClick={() => onPick(id)} className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold ${id === pick ? "bg-orchard/15 ring-2 ring-orchard" : "bg-card ring-1 ring-bark/20"}`}>
          <img src={itemIcon(id)} alt="" width={32} height={32} className="h-8 w-8" />
          {itemName(id)} ×{items.find((i) => i.itemId === id)?.quantity ?? 0}
        </button>
      ))}
    </div>
  );
}
