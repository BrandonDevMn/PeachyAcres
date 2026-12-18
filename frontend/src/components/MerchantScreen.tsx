import { useEffect, useState } from "react";
import { ITEMS, type InventoryItem } from "@shared/items";
import type { MerchantResponse } from "@shared/types";
import { buyFrom, getInventory, getMerchant, sellTo } from "../api";
import { itemIcon, personIcon } from "../icons";
import type { Merchant } from "../merchants";

// A town buyer: Gill McReel (docs/specs/023-gill-mcreel.md) and Rocky McPebble (026). The server
// sets the prices and does each sale; this screen shows them.

const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));

export default function MerchantScreen({
  merchant,
  onOffline,
  random = Math.random,
}: {
  merchant: Merchant;
  onOffline: () => void;
  random?: () => number;
}) {
  const [greeting] = useState(() => merchant.greetings[Math.floor(random() * merchant.greetings.length)]!);
  const [said, setSaid] = useState<string>(greeting);
  const [prices, setPrices] = useState<MerchantResponse["prices"] | null>(null);
  const [stock, setStock] = useState<NonNullable<MerchantResponse["stock"]>>([]);
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([getMerchant(merchant.id), getInventory()])
      .then(([m, i]) => {
        setPrices(m.prices);
        setStock(m.stock ?? []);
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
      const answer = await sellTo(merchant.id, { itemId, quantity });
      if (answer.kind === "sold") {
        setItems(answer.sale.items);
        setSaid(merchant.catchphrase);
      } else {
        await load(); // the backpack changed elsewhere: show what's really there
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  // Spec 027: take a starter tool.
  const take = async (itemId: InventoryItem["itemId"]) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await buyFrom(merchant.id, { itemId });
      if (answer.kind === "bought") {
        setItems(answer.purchase.items);
        setSaid(merchant.thanks);
      } else {
        await load();
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const gold = items?.find((i) => i.itemId === "gold")?.quantity ?? 0;
  const priceOf = (id: string) => prices?.find((p) => p.itemId === id)?.price;
  const wares = (items ?? []).filter((i) => priceOf(i.itemId) !== undefined);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <img src={personIcon(merchant.portrait)} alt={merchant.name} width={96} height={96} className="h-24 w-24 shrink-0 rounded-2xl bg-peach-100" />
        <p data-testid="merchant-says" aria-live="polite" className="relative flex-1 rounded-2xl bg-white p-3 font-semibold shadow-sm ring-1 ring-peach-100">
          <span aria-hidden="true" className="absolute -left-1.5 top-6 h-3 w-3 rotate-45 bg-white" />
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
          {stock.length > 0 && (
            <section aria-labelledby="for-sale" className="flex flex-col gap-2">
              <h2 id="for-sale" className="text-sm font-bold uppercase tracking-wide text-stone-600">
                For sale
              </h2>
              <ul aria-label="For sale" className="flex flex-col gap-3">
                {stock.map(({ itemId, price }) => {
                  const owned = items.some((i) => i.itemId === itemId && i.quantity >= 1);
                  return (
                    <li key={itemId} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-peach-100">
                      <img src={itemIcon(itemId)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{NAMES[itemId]}</p>
                        <p className="text-sm text-stone-600">Starter</p>
                      </div>
                      {owned ? (
                        <span className="text-sm font-semibold text-stone-600">You have one</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void take(itemId)}
                          className="min-h-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:opacity-50"
                        >
                          {price === 0 ? "Take one (free)" : `Buy (${price} Gold)`}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <p className="text-center font-semibold">
            You have <span data-testid="gold">{gold}</span> Gold
          </p>
          {wares.length === 0 ? (
            <p className="pt-2 text-center text-stone-600">{merchant.empty}</p>
          ) : (
            <ul aria-label={merchant.listLabel} className="flex flex-col gap-3">
              {wares.map(({ itemId, quantity }) => {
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
