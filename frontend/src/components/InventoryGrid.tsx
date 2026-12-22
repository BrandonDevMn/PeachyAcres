import { peachies } from "@shared/money";
import { foodInfo } from "@shared/food";
import { type InventoryItem, itemName } from "@shared/items";
import type { PlayerStats } from "@shared/types";
import { useEffect, useState } from "react";
import { eatItem, getMerchant, takeInventory } from "../api";
import { itemIcon } from "../icons";
import { CATEGORIES, CATEGORY_NAME, type Category, buyerOf, categoryOf, gainText, originOf } from "../itemInfo";
import type { Page } from "../menus";
import { useMyTools } from "../myTools";
import { UsesBar, usesText } from "./ToolCard";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// The Bag, docs/ux/bag-and-you.md (BAG-2 to BAG-4).
// The server sends the items; this shows them in categories (Peachies are in the footer), and tapping
// one tells what the game knows about it.

const BUYER_NAME = { gill: "Gill", rocky: "Rocky", petunia: "Petunia", walter: "Walter", marnie: "Marnie", daisy: "Daisy" } as const;

export default function InventoryGrid({
  initialItems = null,
  onOffline,
  onItems,
  onGo,
  stats,
  inBattle = false,
  onStats,
  onToast,
}: {
  /** The Bag as the game last read it, shown at once and then refreshed (bug 2026-12-19). */
  initialItems?: InventoryItem[] | null;
  onOffline: () => void;
  onItems?: (items: InventoryItem[]) => void;
  /** Rule 6: "Sell at Gill's" goes there. */
  onGo?: (page: Page) => void;
  /** BAG-8: for eating. */
  stats?: PlayerStats;
  inBattle?: boolean;
  onStats?: (stats: PlayerStats) => void;
  onToast?: (toast: Toast) => void;
}) {
  const [items, setItems] = useState<InventoryItem[] | null>(initialItems);
  const [filter, setFilter] = useState<Category | "all">("all");
  const [open, setOpen] = useState<InventoryItem | null>(null);
  // The open item's price at the shop that buys it: undefined while asking, null for none.
  const [price, setPrice] = useState<number | null | undefined>(undefined);

  // docs/ux/design-system.md: the footer's Peachies follow the backpack.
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

  // BAG-4: each tool of the open one's tier, with its uses left.
  const tools = (useMyTools(items) ?? []).filter((t) => t.itemId === open?.itemId);

  const show = (item: InventoryItem) => {
    setRefusal(null);
    setOpen(item);
    const buyer = buyerOf(item.itemId);
    setPrice(buyer ? undefined : null);
    if (!buyer) return;
    // A failed read just leaves the price out (edge cases).
    getMerchant(buyer)
      .then((m) => setPrice(m.prices.find((p) => p.itemId === item.itemId)?.price ?? null))
      .catch(() => setPrice(null));
  };

  // BAG-8: eat one of the open food; the sheet stays for another until they're gone.
  const [eating, setEating] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const food = open && foodInfo(open.itemId);
  const full = !!stats && stats.health.current >= stats.health.max && stats.energy.current >= stats.energy.max;
  const cantEat = inBattle ? "You're in a battle. Eat from its Item button." : full ? "You're full." : null;
  const eat = async (item: InventoryItem, close: () => void) => {
    setEating(true);
    setRefusal(null);
    try {
      const answer = await eatItem(item.itemId);
      if (answer.kind === "done") {
        onStats?.(answer.answer.stats);
        setItems(answer.answer.items);
        onToast?.({ icon: itemIcon(item.itemId), text: gainText(answer.answer) });
        const left = answer.answer.items.find((i) => i.itemId === item.itemId);
        if (left) setOpen(left);
        else close();
      } else setRefusal(answer.message);
      setEating(false);
    } catch {
      onOffline();
    }
  };

  // Not ready yet: soft placeholder tiles, never a loading text (DS-16).
  if (!items) {
    return (
      <ul aria-label="Loading your items" aria-busy="true" className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <li key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-peach-100" />
        ))}
      </ul>
    );
  }
  // Rule 5: Peachies show in the footer, not as a tile.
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
              {food && (
                <>
                  <p data-testid="food-gain" className="font-semibold">
                    {gainText(food)}
                  </p>
                  <button
                    type="button"
                    disabled={eating || cantEat !== null}
                    onClick={() => void eat(open, close)}
                    className="mt-2 min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
                  >
                    Eat
                  </button>
                  {(refusal ?? cantEat) && (
                    <p role="status" className="text-sm text-bark/80">
                      {refusal ?? cantEat}
                    </p>
                  )}
                </>
              )}
              {tools.length > 0 && (
                <ul aria-label="Each one" className="flex max-h-[35vh] w-full flex-col gap-2 overflow-y-auto text-left">
                  {tools.map((t) => (
                    <li key={`${t.id}-${t.inUse}`} className="rounded-xl bg-card px-3 py-2 text-sm shadow-sm ring-1 ring-bark/10">
                      <span className="flex justify-between gap-2">
                        <span className="font-semibold">{usesText(t)}{t.count > 1 ? ` ×${t.count}` : ""}</span>
                        {t.inUse && <span className="font-semibold text-orchard">In use</span>}
                      </span>
                      <UsesBar tool={t} />
                    </li>
                  ))}
                </ul>
              )}
              {buyer && price !== null && (
                <p data-testid="item-price" className="font-semibold">
                  {price === undefined ? "Asking the shop…" : `${BUYER_NAME[buyer]} pays ${peachies(price)} each`}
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
