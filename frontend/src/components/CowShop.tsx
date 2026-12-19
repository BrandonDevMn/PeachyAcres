import type { InventoryItem } from "@shared/items";
import { useEffect, useState } from "react";
import { buyChicken, buyCow, getBarns, getCoops, getInventory } from "../api";
import { animalIcon } from "../icons";
import { DAISY_COWS } from "../merchants";
import type { Toast } from "./Toasts";

// Daisy McMoo's animals, shown on her page under her shop: cows (docs/specs/048-livestock.md,
// 250 Gold) and chickens (050-chicken-coops.md, 100 Gold), each into the first open slot.

export const COW_PRICE = 250;
export const CHICKEN_PRICE = 100;

interface AnimalKind {
  title: string;
  label: string;
  price: number;
  home: string;
  icon: string;
  button: string;
  noBuilding: string;
  full: string;
  /** Daisy's line after buying, if she has one for this animal. */
  bought?: string;
  /** Open slots, and whether there is any building yet. */
  read: () => Promise<{ buildings: number; open: number }>;
  buy: () => Promise<{ kind: "done"; answer: { items: InventoryItem[]; name: string; where: string } } | { kind: "refused"; message: string }>;
}

const openIn = (slots: readonly (readonly unknown[])[]) => slots.reduce((n, s) => n + s.filter((x) => x === null).length, 0);

export const COWS: AnimalKind = {
  title: "Cows",
  label: "A dairy cow",
  price: COW_PRICE,
  home: "lives in your barn",
  icon: animalIcon("cow"),
  button: "Buy a cow",
  noBuilding: "Build a barn first. Walter McHammer builds them.",
  full: DAISY_COWS.full,
  bought: DAISY_COWS.bought,
  read: async () => {
    const b = await getBarns();
    return { buildings: b.barns.length, open: openIn(b.barns.map((x) => x.stalls)) };
  },
  buy: async () => {
    const r = await buyCow();
    return r.kind === "done" ? { kind: "done", answer: { items: r.answer.items, name: r.answer.cow.name, where: `Barn ${r.answer.cow.barn}` } } : r;
  },
};

export const CHICKENS: AnimalKind = {
  title: "Chickens",
  label: "A laying hen",
  price: CHICKEN_PRICE,
  home: "lives in your coop",
  icon: animalIcon("chicken"),
  button: "Buy a chicken",
  noBuilding: "Build a coop first. Walter McHammer builds them.",
  full: "Your coops are full.",
  read: async () => {
    const c = await getCoops();
    return { buildings: c.coops.length, open: openIn(c.coops.map((x) => x.nests)) };
  },
  buy: async () => {
    const r = await buyChicken();
    return r.kind === "done" ? { kind: "done", answer: { items: r.answer.items, name: r.answer.chicken.name, where: `Coop ${r.answer.chicken.coop}` } } : r;
  },
};

export default function CowShop({
  kind = COWS,
  onItems,
  onOffline,
  onToast,
}: {
  kind?: AnimalKind;
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
}) {
  const [room, setRoom] = useState<{ buildings: number; open: number } | null>(null);
  const [gold, setGold] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([kind.read(), getInventory()])
      .then(([r, items]) => {
        setRoom(r);
        setGold(items.find((i) => i.itemId === "gold")?.quantity ?? 0);
      })
      .catch(onOffline);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!room || gold === null) return null;
  const why = room.buildings === 0 ? kind.noBuilding : room.open === 0 ? kind.full : gold < kind.price ? `You need ${kind.price} Gold` : null;

  const buy = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await kind.buy();
      if (answer.kind === "done") {
        const { items, name, where } = answer.answer;
        setGold(items.find((i) => i.itemId === "gold")?.quantity ?? 0);
        setRoom(await kind.read());
        onItems?.(items);
        setSaid(kind.bought ?? `${name} moved into ${where}.`);
        onToast?.({ icon: kind.icon, text: `${name} moved into ${where}` });
      } else {
        setSaid(answer.message);
        await load();
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const id = `animals-${kind.title.toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="mt-4 flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
      <h2 id={id} className="font-rounded text-lg font-bold">
        {kind.title}
      </h2>
      <div className="flex items-center gap-3">
        <img src={kind.icon} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-xl bg-peach-100" />
        <div className="flex-1">
          <p className="font-semibold">{kind.label}</p>
          <p className="text-sm text-bark/70">
            {kind.price} Gold · {kind.home}
          </p>
        </div>
      </div>
      {(said ?? why) && (
        <p data-testid={kind === COWS ? "cow-says" : "chicken-says"} role="status" className="rounded-2xl bg-peach-100 p-3 font-semibold">
          {said ?? why}
        </p>
      )}
      <button
        type="button"
        disabled={busy || why !== null}
        onClick={() => void buy()}
        className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
      >
        {kind.button}
      </button>
    </section>
  );
}
