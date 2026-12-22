import { useEffect, useState } from "react";
import { ITEMS, type InventoryItem, type ItemId } from "@shared/items";
import { toolInfo } from "@shared/tools";
import type { MerchantResponse, Month } from "@shared/types";
import { buyFrom, getInventory, getMerchant, sellTo } from "../api";
import { itemIcon, personIcon } from "../icons";
import type { Merchant } from "../merchants";
import QuantityPicker from "./QuantityPicker";
import type { Toast } from "./Toasts";

// A town merchant: Gill Netter (docs/design/town.md), Rocky Rhodes (026) and Petunia
// Potts (030). The server sets the prices and does each sale and purchase; this screen shows them.

/** docs/ux/design-system.md: each shop's last rows this session. */
const lastShops = new Map<string, { prices: MerchantResponse["prices"]; stock: NonNullable<MerchantResponse["stock"]>; items: InventoryItem[] }>();
/** "Delete everything" forgets them. */
export function forgetShops(): void {
  lastShops.clear();
}

const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));

export default function MerchantScreen({
  merchant,
  month,
  onItems,
  onOffline,
  onToast,
  random = Math.random,
}: {
  merchant: Merchant;
  /** The player's month: Petunia has her own line in Winturr (docs/design/town.md). */
  month?: Month;
  /** docs/ux/design-system.md: the backpack after loading and after each trade, so the HUD's Gold keeps up. */
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  /** docs/ux/town-screens.md: "+15 Gold" after a trade. */
  onToast?: (toast: Toast) => void;
  random?: () => number;
}) {
  const [greeting] = useState(() =>
    month === "winturr" && merchant.winturr ? merchant.winturr : merchant.greetings[Math.floor(random() * merchant.greetings.length)]!,
  );
  const [said, setSaid] = useState<string>(greeting);
  // docs/ux/design-system.md: the last rows seen show at once; the buttons wait for the fresh answer.
  const seen = lastShops.get(merchant.id);
  const [prices, setPrices] = useState<MerchantResponse["prices"] | null>(seen?.prices ?? null);
  const [stock, setStock] = useState<NonNullable<MerchantResponse["stock"]>>(seen?.stock ?? []);
  const [items, setItems] = useState<InventoryItem[] | null>(seen?.items ?? null);
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  // docs/ux/town-screens.md: how many of each row; 1 until changed.
  const [counts, setCounts] = useState<Record<string, number>>({});
  const countOf = (id: string, max: number) => Math.max(1, Math.min(counts[id] ?? 1, max));
  const setCount = (id: string, n: number) => setCounts((now) => ({ ...now, [id]: n }));

  const load = () =>
    Promise.all([getMerchant(merchant.id), getInventory()])
      .then(([m, i]) => {
        setPrices(m.prices);
        setStock(m.stock ?? []);
        setItems(i);
        setFresh(true);
      })
      .catch(onOffline);

  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (items) onItems?.(items);
    if (items && prices) lastShops.set(merchant.id, { prices, stock, items });
  }, [items, prices, stock, onItems]);

  const sell = async (itemId: ItemId, quantity: number) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await sellTo(merchant.id, { itemId, quantity });
      if (answer.kind === "sold") {
        setItems(answer.sale.items);
        setSaid(merchant.catchphrase);
        setCount(itemId, 1);
        onToast?.({ icon: itemIcon("gold"), text: `+${answer.sale.goldEarned} Gold` });
      } else {
        await load(); // the backpack changed elsewhere: show what's really there
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  // docs/design/town.md: take a starter tool. docs/design/town.md: buy seeds for Gold.
  const take = async (itemId: ItemId, quantity = 1, paid = false) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await buyFrom(merchant.id, paid ? { itemId, quantity } : { itemId });
      if (answer.kind === "bought") {
        setItems(answer.purchase.items);
        setSaid(paid && !toolInfo(itemId) ? merchant.catchphrase : merchant.thanks); // TOWN-7
        setCount(itemId, 1);
        onToast?.(
          paid
            ? { icon: itemIcon("gold"), text: `−${answer.purchase.goldSpent} Gold` }
            : { icon: itemIcon(itemId), text: `+1 ${NAMES[itemId]}` },
        );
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

  const locked = busy || !fresh;
  const primary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
  const heading = "font-rounded text-lg font-bold";

  return (
    <div className="flex flex-col gap-4">
      {/* Rule 1: the person first. */}
      <div data-testid="merchant-card" className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <div className="flex items-center gap-3">
          <img src={personIcon(merchant.portrait)} alt={merchant.name} width={112} height={112} className="h-28 w-28 shrink-0 rounded-2xl bg-peach-100" />
          <div className="min-w-0">
            <p className="font-rounded text-xl font-bold">{merchant.name}</p>
            <p className="text-sm text-bark/80">{merchant.tagline}</p>
          </div>
        </div>
        <p data-testid="merchant-says" aria-live="polite" className="relative rounded-2xl bg-peach-100 p-3 font-semibold">
          <span aria-hidden="true" className="absolute -top-1.5 left-12 h-3 w-3 rotate-45 bg-peach-100" />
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
          {/* Rule 2: Buy (only shops that sell something). */}
          {(stock.length > 0 || merchant.id === "petunia") && (
            <section aria-labelledby="for-sale" className="flex flex-col gap-2">
              <h2 id="for-sale" className={heading}>
                Buy
              </h2>
              {stock.length === 0 ? (
                <p className="text-bark/70">Nothing for sale this season.</p>
              ) : (
                <ul aria-label="For sale" className="flex flex-col gap-3">
                  {stock.map(({ itemId, price }) => {
                    const owned = items.some((i) => i.itemId === itemId && i.quantity >= 1);
                    // Rule 3: up to 99 (docs/design/town.md), and never past what Gold pays for.
                    const max = price > 0 ? Math.min(99, Math.floor(gold / price)) : 1;
                    const n = countOf(itemId, Math.max(1, max));
                    const tool = toolInfo(itemId); // TOWN-7: one of each, so no choosing how many
                    const single = price === 0 || tool !== null;
                    return (
                      <li key={itemId} className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
                        <div className="flex items-center gap-3">
                          <img src={itemIcon(itemId)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold">{NAMES[itemId]}</p>
                            <p className="text-sm text-bark/70">{price === 0 ? "Starter" : tool ? `${price} Gold` : `${price} Gold each`}</p>
                            {tool && (
                              <p className="text-sm text-bark/70">
                                {tool.energyPerGo} energy, finds {tool.findDie > 1 ? `1 to ${tool.findDie}` : "1"}
                              </p>
                            )}
                          </div>
                          {(price === 0 || (single && owned)) &&
                            (owned ? (
                              <span className="text-sm font-semibold text-bark/70">You have one</span>
                            ) : (
                              <button type="button" disabled={locked} onClick={() => void take(itemId)} className={primary}>
                                Take one (free)
                              </button>
                            ))}
                        </div>
                        {tool && price > 0 && !owned && (
                          <button type="button" disabled={locked || max < 1} onClick={() => void take(itemId, 1, true)} aria-label={`Buy ${NAMES[itemId]} for ${price} Gold`} className={`${primary} w-full`}>
                            Buy for {price} Gold
                          </button>
                        )}
                        {!single && (
                          <div className="flex items-center justify-between gap-2">
                            <QuantityPicker value={n} max={Math.max(1, max)} name={NAMES[itemId]!} disabled={locked || max < 1} onChange={(v) => setCount(itemId, v)} />
                            <button type="button" disabled={locked || max < 1} onClick={() => void take(itemId, n, true)} className={`${primary} flex-1`}>
                              Buy {n} for {price * n} Gold
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* Rule 2: Sell. */}
          <section aria-labelledby="to-sell" className="flex flex-col gap-2">
            <h2 id="to-sell" className={heading}>
              Sell
            </h2>
            {wares.length === 0 ? (
              <p className="text-bark/70">{merchant.empty}</p>
            ) : (
              <ul aria-label={merchant.listLabel} className="flex flex-col gap-3">
                {wares.map(({ itemId, quantity }) => {
                  const price = priceOf(itemId)!;
                  const n = countOf(itemId, quantity);
                  return (
                    <li key={itemId} className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
                      <div className="flex items-center gap-3">
                        <img src={itemIcon(itemId)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">
                            {NAMES[itemId]} <span className="font-normal text-bark/70">×{quantity}</span>
                          </p>
                          <p className="text-sm text-bark/70">{price} Gold each</p>
                        </div>
                        <button
                          type="button"
                          disabled={locked || n === quantity}
                          onClick={() => setCount(itemId, quantity)}
                          aria-label={`All ${NAMES[itemId]}`}
                          className="min-h-11 min-w-11 rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600 disabled:opacity-40"
                        >
                          All
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <QuantityPicker value={n} max={quantity} name={NAMES[itemId]!} disabled={locked} onChange={(v) => setCount(itemId, v)} />
                        <button type="button" disabled={locked} onClick={() => void sell(itemId as ItemId, n) /* wares are only items this shop prices */} className={`${primary} flex-1`}>
                          Sell {n} for {price * n} Gold
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
