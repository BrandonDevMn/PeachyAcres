import { useEffect, useState } from "react";
import { ITEMS, type InventoryItem } from "@shared/items";
import type { GillResponse } from "@shared/types";
import { getGillPrices, getInventory, sellToGill } from "../api";
import { itemIcon, personIcon } from "../icons";

// Gill McReel buys fish, docs/specs/023-gill-mcreel.md rules 2 to 4. The server sets the prices
// and does the sale; this screen shows them.

export const GREETINGS = [
  "Ahoy! Did I ever tell you about the fish bigger than the town hall?",
  "Fins? I'll buy 'em. Don't ask what for.",
  "Smell that? That's the smell of business!",
  "That fish story? It got bigger since yesterday. So did the fish.",
] as const;
export const CATCHPHRASE = "You hook 'em, I book 'em!";
export const NO_FISH = "Come back when you've hooked something!";

const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));

export default function GillScreen({ onOffline, random = Math.random }: { onOffline: () => void; random?: () => number }) {
  const [greeting] = useState(() => GREETINGS[Math.floor(random() * GREETINGS.length)]!);
  const [said, setSaid] = useState<string>(greeting);
  const [prices, setPrices] = useState<GillResponse["prices"] | null>(null);
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([getGillPrices(), getInventory()])
      .then(([p, i]) => {
        setPrices(p);
        setItems(i);
      })
      .catch(onOffline);

  useEffect(() => {
    void load();
  }, []);

  const sell = async (itemId: InventoryItem["itemId"], quantity: number) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await sellToGill({ itemId, quantity });
      if (answer.kind === "sold") {
        setItems(answer.sale.items);
        setSaid(CATCHPHRASE);
      } else {
        await load(); // the backpack changed elsewhere: show what's really there
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const gold = items?.find((i) => i.itemId === "gold")?.quantity ?? 0;
  const priceOf = (id: string) => prices?.find((p) => p.itemId === id)?.price;
  const fish = (items ?? []).filter((i) => priceOf(i.itemId) !== undefined);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <img src={personIcon("gill")} alt="Gill McReel" width={96} height={96} className="h-24 w-24 shrink-0 rounded-2xl bg-peach-100" />
        <p
          data-testid="gill-says"
          aria-live="polite"
          className="relative flex-1 rounded-2xl bg-white p-3 font-semibold shadow-sm ring-1 ring-peach-100"
        >
          <span aria-hidden="true" className="absolute -left-1.5 top-6 h-3 w-3 rotate-45 bg-white ring-0" />
          {said}
        </p>
      </div>

      {items === null || prices === null ? (
        <ul aria-label="Loading" aria-busy="true" className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <li key={i} className="h-20 animate-pulse rounded-2xl bg-peach-100" />
          ))}
        </ul>
      ) : (
        <>
          <p className="text-center font-semibold">
            You have <span data-testid="gold">{gold}</span> Gold
          </p>
          {fish.length === 0 ? (
            <p className="pt-2 text-center text-stone-600">{NO_FISH}</p>
          ) : (
            <ul aria-label="Your fish" className="flex flex-col gap-3">
              {fish.map(({ itemId, quantity }) => {
                const price = priceOf(itemId)!;
                return (
                  <li key={itemId} className="flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-peach-100">
                    <div className="flex items-center gap-3">
                      <img src={itemIcon(itemId)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">
                          {NAMES[itemId]} <span className="font-normal text-stone-600">×{quantity}</span>
                        </p>
                        <p className="text-sm text-stone-600">{price} Gold each</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void sell(itemId, 1)}
                        className="min-h-11 flex-1 rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600 active:bg-peach-100 disabled:opacity-50"
                      >
                        Sell 1
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void sell(itemId, quantity)}
                        className="min-h-11 flex-1 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:opacity-50"
                      >
                        Sell all ({price * quantity} Gold)
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
