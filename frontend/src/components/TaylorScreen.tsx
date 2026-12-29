import { CLOTHES, type Clothes, STARTER_CLOTHES, clothesIn, clothesOf } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { peachies } from "@shared/money";
import { useContext, useEffect, useState } from "react";
import { buyClothes, getClothier, getInventory } from "../api";
import { itemIcon, wearIcon } from "../icons";
import { TAYLOR } from "../taylor";
import { OutfitContext } from "./AvatarScenes";
import { CLOTHING } from "./OutfitEditor";
import SellButton from "./SellButton";
import type { Toast } from "./Toasts";
import TownPage from "./TownPage";

// Seams Right, Taylor Hemmings' shop (docs/design/town.md TOWN-8, TOWN-9): the clothes for sale, in the Wardrobe's sections. Taylor buys clothes too (TOWN-10).

type ForSale = Clothes & { price: number };

export default function TaylorScreen({ onSell, onItems, onOffline, onToast, random = Math.random }: { onSell?: () => void; onItems?: (items: InventoryItem[]) => void; onOffline: () => void; onToast?: (toast: Toast) => void; random?: () => number }) {
  const [greeting] = useState(() => TAYLOR.greetings[Math.floor(random() * TAYLOR.greetings.length)]!);
  const wears = useContext(OutfitContext);
  const [said, setSaid] = useState<string | null>(null);
  const [stock, setStock] = useState<ForSale[] | null>(null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [open, setOpen] = useState(CLOTHING[0]!.name);
  const [busy, setBusy] = useState(false);

  const has = (now: InventoryItem[]) => {
    setItems(now);
    onItems?.(now);
  };
  useEffect(() => {
    Promise.all([getClothier(), getInventory()])
      .then(([shop, bag]) => {
        setStock((shop.stock ?? []).flatMap(({ itemId, price }) => { const piece = clothesOf(itemId); return piece ? [{ ...piece, price }] : []; }));
        has(bag);
      })
      .catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!stock) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Opening the shop…
      </p>
    );
  }

  const count = (id: string, bag = items) => bag.find((i) => i.itemId === id)?.quantity ?? 0;
  const hasAll = (bag: InventoryItem[]) => CLOTHES.every(({ id, set }) => set !== "core" || count(id, bag) > 0);
  /** TOWN-6: something from the shop, not only what everyone starts with. */
  const outAndAbout = clothesIn(wears).some((id) => !(STARTER_CLOTHES as readonly string[]).includes(id) && clothesOf(id)!.set);
  const opening = hasAll(items) ? TAYLOR.hasAll : outAndAbout ? TAYLOR.wearing : greeting;

  const buy = async (piece: ForSale) => {
    if (busy) return;
    if (count("gold") < piece.price) return setSaid(TAYLOR.short);
    setBusy(true);
    try {
      const answer = await buyClothes(piece.id);
      if (answer.kind === "done") {
        const bag = answer.answer.items;
        setSaid(count(piece.id) > 0 ? TAYLOR.hadIt : hasAll(bag) ? TAYLOR.hasAll : TAYLOR.sold);
        has(bag);
        onToast?.({ icon: itemIcon(piece.id), text: `+1 ${piece.name}` });
      } else {
        setSaid(TAYLOR.short);
        has(await getInventory());
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const slots = CLOTHING.find((s) => s.name === open)!.rows.flatMap((row) => ("slot" in row ? [row.slot] : []));
  const shown = stock.filter(({ slot }) => slots.includes(slot));
  return (
    <TownPage
      person="taylor"
      name={TAYLOR.name}
      line={TAYLOR.menuLine}
      says={said ?? opening}
      testId="taylor-says"
      lines={TAYLOR.greetings}
      onTalk={setSaid}
      random={random}
      action={<SellButton name={TAYLOR.name} onSell={onSell} />}
      tabs={[
        {
          name: "Buy",
          content: (
            <div className="flex flex-col gap-3">
              <div role="group" aria-label="Clothes" className="-mx-1 flex gap-2 overflow-x-auto overscroll-x-contain px-1 [scrollbar-width:none]">
                {CLOTHING.map(({ name }) => (
                  <button key={name} type="button" aria-pressed={open === name} onClick={() => setOpen(name)} className={`min-h-11 min-w-11 shrink-0 rounded-full px-4 font-semibold ${open === name ? "bg-peach-600 text-white" : "bg-card shadow-sm"}`}>
                    {name}
                  </button>
                ))}
              </div>
              <p className="px-1 text-sm text-bark/70">You can change a piece's color in your Wardrobe, for free.</p>
              <ul aria-label="For sale" className="grid grid-cols-2 gap-3">
                {shown.map((piece) => (
                  <li key={piece.id} className="flex flex-col items-center gap-2 rounded-2xl bg-card p-3 text-center shadow-sm">
                    <img src={wearIcon(piece.slot, piece.id)} alt="" width={96} height={96} loading="lazy" className="h-24 w-24 rounded-xl bg-peach-100" />
                    <div className="flex flex-1 flex-col justify-center">
                      <p className="leading-tight font-bold text-balance">{piece.name}</p>
                      {count(piece.id) > 0 && <p className="text-sm text-bark/70">You have {count(piece.id)}</p>}
                    </div>
                    <button type="button" disabled={busy} onClick={() => void buy(piece)} aria-label={`Buy ${count(piece.id) > 0 ? "another " : ""}${piece.name} for ${peachies(piece.price)}`} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-2 text-sm font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600">
                      {count(piece.id) > 0 ? "Another" : "Buy"} for {piece.price}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ),
        },
      ]}
    />
  );
}
