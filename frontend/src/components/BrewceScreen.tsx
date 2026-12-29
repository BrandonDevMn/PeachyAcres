import type { InventoryItem } from "@shared/items";
import { useState } from "react";
import { buyMagicTable, buyStand, getAlchemy, getMagicTable } from "../api";
import { BREWCE } from "../brewce";
import { menuIcon } from "../icons";
import { remember } from "../known";
import { type Build, useBuilds } from "./Builds";
import SellButton from "./SellButton";
import type { Toast } from "./Toasts";
import TownPage from "./TownPage";

// Brewitched, Brewce Charmwell's shop (docs/design/town.md): alchemy stands (alchemy.md) and the magic table (magic.md). He buys
// potions, scrolls and runes (TOWN-2).

const BUILDS: readonly Build[] = [
  { Single: "Alchemy Stand", about: "Brews potions, overnight", icon: menuIcon("alchemy"), built: BREWCE.soldStand, read: async () => { const a = remember("alchemy", await getAlchemy()); return { owned: a.stands.length, next: a.nextCost }; }, build: buyStand },
  { Single: "Magic Table", once: true, about: "Make spell scrolls and enchant tools", icon: menuIcon("magic-table"), built: BREWCE.soldTable, read: async () => { const m = remember("magic-table", await getMagicTable()); return { owned: m.built ? 1 : 0, next: m.cost }; }, build: buyMagicTable },
];

export default function BrewceScreen({ onSell, onItems, onOffline, onToast, random = Math.random }: { onSell?: () => void; onItems?: (items: InventoryItem[]) => void; onOffline: () => void; onToast?: (toast: Toast) => void; random?: () => number }) {
  const [greeting] = useState(() => BREWCE.greetings[Math.floor(random() * BREWCE.greetings.length)]!);
  const [said, setSaid] = useState<string | null>(null);
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const shop = useBuilds(BUILDS, { verb: "Buy", short: BREWCE.short, onOffline, onToast });
  if (!shop) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Brewce is looking for his glasses…
      </p>
    );
  }
  const has = (now: InventoryItem[]) => {
    setItems(now);
    onItems?.(now);
  };
  return (
    <TownPage
      person="brewce"
      name={BREWCE.name}
      line={BREWCE.menuLine}
      // TOWN-6: his line about coin, only when it's Peachies that are missing.
      says={said ?? (shop.cant("gold") ? BREWCE.short : greeting)}
      testId="brewce-says"
      lines={BREWCE.greetings}
      onTalk={setSaid}
      random={random}
      action={<SellButton name={BREWCE.name} onSell={onSell} />}
      tabs={[{ name: "Buy", content: shop.rows({ items: items ?? shop.first, setItems: has, say: setSaid }) }]}
    />
  );
}
