import { type InventoryItem, itemName } from "@shared/items";
import { useEffect, useState } from "react";
import { getMerchant, takeInventory } from "../api";
import { itemIcon } from "../icons";
import { CATEGORIES, CATEGORY_NAME, type Category, buyerOf, categoryOf, originOf } from "../itemInfo";
import type { Page } from "../menus";
import Sheet from "./Sheet";

// The Bag, docs/specs/008-inventory.md rule 5 and docs/specs/033-ux-town-bag-you.md rules 5 and 6.
// The server sends the items; this shows them in categories (Gold is in the HUD), and tapping
// one tells what the game knows about it.

const BUYER_NAME = { gill: "Gill", rocky: "Rocky", petunia: "Petunia", timber: "Timber", marnie: "Marnie", daisy: "Daisy" } as const;

export default function InventoryGrid({
  initialItems = null,
  onOffline,
  onItems,
  onGo,
}: {
  /** The Bag as the game last read it, shown at once and then refreshed (bug 2026-12-19). */
  initialItems?: InventoryItem[] | null;
  onOffline: () => void;
  onItems?: (items: InventoryItem[]) => void;
  /** Rule 6: "Sell at Gill's" goes there. */
  onGo?: (page: Page) => void;
}) {
  const [items, setItems] = useState<InventoryItem[] | null>(initialItems);
  const [filter, setFilter] = useState<Category | "all">("all");
  const [open, setOpen] = useState<InventoryItem | null>(null);
  // The open item's price at the shop that buys it: undefined while asking, null for none.
  const [price, setPrice] = useState<number | null | undefined>(undefined);

  // Spec 031 rule 3: the HUD's Gold follows the backpack.
  useEffect(() => {
    if (items) onItems?.(items);
  }, [items, onItems]);

  useEffect(() => {
    let cancelled = false;
    takeInventory()
      .then((list) => !cancelled && setItems(list))
      .catch(() => !cancelled && onOffline());
    return () => {
      cancelled = true;
    };
  }, [onOffline]);

  const show = (item: InventoryItem) => {
    setOpen(item);
    const buyer = buyerOf(item.itemId);
    setPrice(buyer ? undefined : null);
    if (!buyer) return;
    // A failed read just leaves the price out (edge cases).
    getMerchant(buyer)
      .then((m) => setPrice(m.prices.find((p) => p.itemId === item.itemId)?.price ?? null))
      .catch(() => setPrice(null));
  };

  // Not ready yet: soft placeholder tiles, never a loading text (spec 014 rule 2).
  if (!items) {
    return (
      <ul aria-label="Loading your items" aria-busy="true" className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <li key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-peach-100" />
        ))}
      </ul>
    );
  }
  // Rule 5: Gold shows in the HUD, not as a tile.
  const things = items.filter((i) => categoryOf(i.itemId) !== null);
  if (things.length === 0) return <p className="pt-5 text-center text-stone-600">Your backpack is empty.</p>;

  const present = CATEGORIES.filter((c) => things.some((i) => categoryOf(i.itemId) === c));
  const chosen = filter !== "all" && present.includes(filter) ? filter : "all";
  const shown = things.filter((i) => chosen === "all" || categoryOf(i.itemId) === chosen);
  const buyer = open ? buyerOf(open.itemId) : null;

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Categories" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(["all", ...present] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={c === chosen}
            onClick={() => setFilter(c)}
            className={`min-h-11 min-w-11 shrink-0 rounded-full px-4 text-sm font-semibold ${c === chosen ? "bg-peach-600 text-white" : "bg-card text-bark shadow-sm"}`}
          >
            {CATEGORY_NAME[c]}
          </button>
        ))}
      </div>

      <ul aria-label="Your items" className="grid grid-cols-3 gap-3">
        {shown.map((item) => (
          <li key={item.itemId}>
            <button
              type="button"
              aria-label={`${itemName(item.itemId)}, ${item.quantity}`}
              onClick={() => show(item)}
              className="flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl bg-card p-2 shadow-sm"
            >
              <span className="relative block w-full">
                <img src={itemIcon(item.itemId)} alt="" width={96} height={96} className="block aspect-square w-full rounded-xl bg-peach-100" />
                <span className="absolute -right-1 -bottom-1 min-w-7 rounded-full bg-peach-600 px-1.5 text-center text-sm font-bold text-white ring-2 ring-white">
                  {item.quantity}
                </span>
              </span>
              <span className="text-center text-sm font-semibold">{itemName(item.itemId)}</span>
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <Sheet labelledBy="item-sheet-title" onClosed={() => setOpen(null)}>
          {(close) => (
            <div className="flex flex-col items-center gap-2">
              <img src={itemIcon(open.itemId)} alt="" width={96} height={96} className="h-24 w-24 rounded-2xl bg-peach-100" />
              <h2 id="item-sheet-title" className="font-rounded text-xl font-bold">
                {itemName(open.itemId)} ×{open.quantity}
              </h2>
              <p className="text-sm font-semibold text-bark/70">{CATEGORY_NAME[categoryOf(open.itemId)!]}</p>
              <p data-testid="item-origin">{originOf(open.itemId)}</p>
              {buyer && price !== null && (
                <p data-testid="item-price" className="font-semibold">
                  {price === undefined ? "Asking the shop…" : `${BUYER_NAME[buyer]} pays ${price} Gold each`}
                </p>
              )}
              {buyer && typeof price === "number" && onGo && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onGo(buyer);
                  }}
                  className="mt-2 min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500"
                >
                  Sell at {BUYER_NAME[buyer]}&apos;s
                </button>
              )}
              <button type="button" onClick={close} className="min-h-11 min-w-11 w-full rounded-xl px-6 font-semibold text-bark/70">
                Close
              </button>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
