import type { InventoryItem } from "@shared/items";
import type { BarnsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { buyCow, getBarns, getInventory } from "../api";
import { animalIcon } from "../icons";
import { DAISY_COWS } from "../merchants";
import type { Toast } from "./Toasts";

// Daisy McMoo's cows, docs/specs/048-livestock.md: 250 Gold each, into the first open stall. Shown
// on her page under her shop (the Milk pail, feed and milk).

export const COW_PRICE = 250;

export default function CowShop({
  onItems,
  onOffline,
  onToast,
}: {
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
}) {
  const [barns, setBarns] = useState<BarnsResponse | null>(null);
  const [gold, setGold] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([getBarns(), getInventory()])
      .then(([b, items]) => {
        setBarns(b);
        setGold(items.find((i) => i.itemId === "gold")?.quantity ?? 0);
      })
      .catch(onOffline);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!barns || gold === null) return null;
  const open = barns.barns.reduce((n, b) => n + b.stalls.filter((s) => s === null).length, 0);
  const why =
    barns.barns.length === 0 ? "Build a barn first. Walter McHammer builds them." : open === 0 ? DAISY_COWS.full : gold < COW_PRICE ? `You need ${COW_PRICE} Gold` : null;

  const buy = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await buyCow();
      if (answer.kind === "done") {
        const { items, cow, ...list } = answer.answer;
        setBarns(list);
        setGold(items.find((i) => i.itemId === "gold")?.quantity ?? 0);
        onItems?.(items);
        setSaid(DAISY_COWS.bought);
        onToast?.({ icon: animalIcon("cow"), text: `${cow.name} moved into Barn ${cow.barn}` });
      } else {
        setSaid(answer.message);
        await load();
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <section aria-labelledby="cows" className="mt-4 flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
      <h2 id="cows" className="font-rounded text-lg font-bold">
        Cows
      </h2>
      <div className="flex items-center gap-3">
        <img src={animalIcon("cow")} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-xl bg-peach-100" />
        <div className="flex-1">
          <p className="font-semibold">A dairy cow</p>
          <p className="text-sm text-bark/70">{COW_PRICE} Gold · lives in your barn</p>
        </div>
      </div>
      {(said ?? why) && (
        <p data-testid="cow-says" role="status" className="rounded-2xl bg-peach-100 p-3 font-semibold">
          {said ?? why}
        </p>
      )}
      <button
        type="button"
        disabled={busy || why !== null}
        onClick={() => void buy()}
        className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
      >
        Buy a cow
      </button>
    </section>
  );
}
