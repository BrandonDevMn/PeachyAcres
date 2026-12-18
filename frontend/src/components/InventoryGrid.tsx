import { ITEMS, type InventoryItem } from "@shared/items";
import { useEffect, useState } from "react";
import { getInventory } from "../api";
import { itemIcon } from "../icons";

// The Inventory grid, docs/specs/008-inventory.md rule 5. The server sends the items; this only
// shows them: icon, name under it, count badge on the icon's corner. Tiles are not buttons yet.

const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));

export default function InventoryGrid({ onOffline }: { onOffline: () => void }) {
  const [items, setItems] = useState<InventoryItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getInventory()
      .then((list) => !cancelled && setItems(list))
      .catch(() => !cancelled && onOffline());
    return () => {
      cancelled = true;
    };
  }, [onOffline]);

  if (!items) return <p className="pt-5 text-center text-stone-600">Opening your backpack…</p>;
  if (items.length === 0) return <p className="pt-5 text-center text-stone-600">Your backpack is empty.</p>;

  return (
    <ul aria-label="Your items" className="grid grid-cols-3 gap-3">
      {items.map(({ itemId, quantity }) => (
        <li key={itemId} className="flex flex-col items-center gap-1 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-peach-100">
          <span className="relative block w-full">
            <img src={itemIcon(itemId)} alt="" width={96} height={96} className="block aspect-square w-full rounded-xl" />
            <span
              aria-label={`${quantity}`}
              className="absolute -right-1 -bottom-1 min-w-7 rounded-full bg-peach-600 px-1.5 text-center text-sm font-bold text-white ring-2 ring-white"
            >
              {quantity}
            </span>
          </span>
          <span className="text-center text-sm font-semibold">{NAMES[itemId]}</span>
        </li>
      ))}
    </ul>
  );
}
