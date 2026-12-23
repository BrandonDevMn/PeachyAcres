import { foodInfo, isDrink } from "@shared/food";
import { type InventoryItem, type ItemId, itemName } from "@shared/items";
import type { PlayerStats } from "@shared/types";
import { useState } from "react";
import { eatItem } from "../api";
import { itemIcon, menuIcon } from "../icons";
import { gainText } from "../itemInfo";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// "Out of energy", docs/ux/design-system.md DS-20: one pop-up for every button that costs more energy than there is.
// App shows it when OUT_OF_ENERGY_EVENT (api.ts) says so.

const primary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";

export default function OutOfEnergy({
  need,
  stats,
  items,
  onStats,
  onItems,
  onToast,
  onSleep,
  onOffline,
  onClosed,
}: {
  /** The energy the tap needed; undefined when only the server's refusal says it was too little. */
  need: number | undefined;
  stats: PlayerStats | undefined;
  /** The Bag; null until it's read. */
  items: InventoryItem[] | null;
  onStats: (stats: PlayerStats) => void;
  onItems: (items: InventoryItem[]) => void;
  onToast: (toast: Toast) => void;
  onSleep: () => void;
  onOffline: () => void;
  onClosed: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const meals = (items ?? []).filter((i) => (foodInfo(i.itemId)?.energy ?? 0) > 0);

  const eat = async (itemId: ItemId, close: () => void) => {
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await eatItem(itemId);
      if (answer.kind === "done") {
        onStats(answer.answer.stats);
        onItems(answer.answer.items);
        onToast({ icon: itemIcon(itemId), text: gainText(answer.answer) });
        if (need !== undefined && answer.answer.stats.energy.current >= need) close();
      } else setRefusal(answer.message);
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <Sheet labelledBy="out-of-energy-title" onClosed={onClosed}>
      {(close) => (
        <div className="flex max-h-[75dvh] flex-col gap-3">
          <h2 id="out-of-energy-title" className="font-rounded text-xl font-bold">
            Out of energy
          </h2>
          <p>
            {need === undefined ? "You don't have enough energy for that." : `That takes ${need} energy, and you have ${stats?.energy.current ?? 0}.`} {meals.length > 0 ? "Eat something, or sleep to fill it up." : "Sleep to fill it up."}
          </p>
          {meals.length > 0 && (
            <ul aria-label="Food in your Bag" className="flex min-h-0 flex-col gap-2 overflow-y-auto text-left">
              {meals.map((i) => (
                <li key={i.itemId} className="flex items-center gap-3 rounded-2xl bg-peach-100/60 p-2">
                  <img src={itemIcon(i.itemId)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">
                      {itemName(i.itemId)} ×{i.quantity}
                    </p>
                    <p className="text-sm text-bark/70">{gainText(foodInfo(i.itemId)!)}</p>
                  </div>
                  <button type="button" disabled={busy} aria-label={`${isDrink(i.itemId) ? "Drink" : "Eat"} ${itemName(i.itemId)}`} onClick={() => void eat(i.itemId as ItemId, close)} className={primary}>
                    {isDrink(i.itemId) ? "Drink" : "Eat"}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {refusal && (
            <p role="status" className="text-sm font-semibold">
              {refusal}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              close();
              onSleep();
            }}
            className={`${meals.length > 0 ? "text-peach-600 ring-2 ring-peach-600" : "bg-peach-600 text-white active:bg-peach-500"} flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl px-3 font-semibold`}
          >
            <img src={menuIcon("sleep")} alt="" width={28} height={28} className="h-7 w-7 rounded-md" />
            Go to sleep
          </button>
          <button type="button" onClick={close} className="min-h-11 w-full shrink-0 rounded-xl px-3 font-semibold text-bark/70">
            Not now
          </button>
        </div>
      )}
    </Sheet>
  );
}
