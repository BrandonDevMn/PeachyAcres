import type { FishId } from "@shared/fish";
import { isFish } from "@shared/fish";
import { type InventoryItem, itemName } from "@shared/items";
import type { AquariumFish, AquariumResponse } from "@shared/types";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { addFish, getAquarium, getInventory, removeFish } from "../api";
import { itemIcon } from "../icons";
import { known, remember } from "../known";
import { FISH_SIZE, type Swimmer, drawn, resting, startSwimming, swim } from "../swim";
import Sheet, { sheetBody, sheetList } from "./Sheet";
import type { Toast } from "./Toasts";

// The aquarium, docs/ux/aquarium.md (AQUAUI): two buttons, and the tank with the player's fish swimming in it.
// The server says which fish are in it (docs/design/aquarium.md); where they swim is only here.

const calm = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600 disabled:text-stone-600 disabled:ring-stone-300";

type Kinds = { itemId: FishId; quantity: number }[];
/** The tank's fish by kind, in the order they came. */
const kindsIn = (fish: readonly AquariumFish[]): Kinds => [...new Set(fish.map((f) => f.itemId))].map((itemId) => ({ itemId, quantity: fish.filter((f) => f.itemId === itemId).length }));
const kindsInBag = (items: readonly InventoryItem[]) => items.filter((i) => isFish(i.itemId)) as Kinds;

export default function AquariumScreen({
  items,
  onItems,
  onOffline,
  onToast,
  onWalter,
  random = Math.random,
}: {
  /** The Bag; null until it's read. */
  items: InventoryItem[] | null;
  onItems: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  onWalter: () => void;
  random?: () => number;
}) {
  const [aquarium, setAquarium] = useState(() => known<AquariumResponse>("aquarium"));
  /** DS-15: the buttons wait for the fresh answer. */
  const [ready, setReady] = useState(false);
  const [asking, setAsking] = useState<"add" | "remove" | null>(null);

  const refresh = async () => {
    const [a, i] = await Promise.all([getAquarium(), getInventory()]);
    setAquarium(remember("aquarium", a));
    onItems(i);
  };
  useEffect(() => {
    refresh()
      .then(() => setReady(true))
      .catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!aquarium || !items) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Filling the tank…
      </p>
    );
  }
  if (!aquarium.built) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
        <p className="font-semibold">No aquarium yet.</p>
        <p className="text-bark/80">Walter Wall can build you one.</p>
        <button type="button" onClick={onWalter} className={primary}>
          Visit Walter
        </button>
      </div>
    );
  }

  const { fish, capacity } = aquarium;
  const inBag = kindsInBag(items);
  const cantAdd = fish.length >= capacity ? "The tank is full" : inBag.length === 0 ? "No fish in your Bag" : null;
  const cantRemove = fish.length === 0 ? "No fish yet" : null;

  const move = async (what: "add" | "remove", itemId: FishId) => {
    setReady(false);
    try {
      const result = await (what === "add" ? addFish : removeFish)(itemId);
      if (result.kind === "done") {
        const { items: bag, ...tank } = result.answer;
        setAquarium(remember("aquarium", tank));
        onItems(bag);
        onToast?.({ icon: itemIcon(itemId), text: what === "add" ? `${itemName(itemId)} is in the tank` : `+1 ${itemName(itemId)}` });
      } else {
        onToast?.({ icon: itemIcon(itemId), text: result.message });
        await refresh(); // something changed elsewhere: show what's really there
      }
      setReady(true);
    } catch {
      onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-center text-sm font-semibold tabular-nums text-bark/80">
        {fish.length} of {capacity} fish
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <button type="button" disabled={!ready || !!cantAdd} onClick={() => setAsking("add")} className={primary}>
            Add fish
          </button>
          {/* Room for a reason even with none, so the tank never jumps. */}
          <p className="min-h-5 text-center text-sm text-bark/80">{cantAdd}</p>
        </div>
        <div className="flex flex-col gap-1">
          <button type="button" disabled={!ready || !!cantRemove} onClick={() => setAsking("remove")} className={secondary}>
            Remove fish
          </button>
          <p className="min-h-5 text-center text-sm text-bark/80">{cantRemove}</p>
        </div>
      </div>
      <Tank fish={fish} random={random} />
      {asking && (
        <FishSheet
          title={asking === "add" ? "Which fish do you want to add?" : "Which fish do you want to remove?"}
          kinds={asking === "add" ? inBag : kindsIn(fish)}
          where={asking === "add" ? "in your Bag" : "in the tank"}
          onPick={(itemId) => void move(asking, itemId)}
          onClosed={() => setAsking(null)}
        />
      )}
    </div>
  );
}

function FishSheet({ title, kinds, where, onPick, onClosed }: { title: string; kinds: Kinds; where: string; onPick: (itemId: FishId) => void; onClosed: () => void }) {
  // What it opened with: the lists change while it slides away.
  const [shown] = useState(kinds);
  const picked = useRef(false);
  return (
    <Sheet labelledBy="fish-title" onClosed={onClosed}>
      {(close) => (
        <div className={sheetBody}>
          <h2 id="fish-title" className="font-rounded text-xl font-bold">
            {title}
          </h2>
          <ul aria-label="Fish" className={sheetList}>
            {shown.map(({ itemId, quantity }) => (
              <li key={itemId}>
                <button
                  type="button"
                  onClick={() => {
                    if (picked.current) return; // one tap, one fish
                    picked.current = true;
                    close();
                    onPick(itemId);
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-peach-100 px-3 py-2 text-left"
                >
                  <img src={itemIcon(itemId)} alt="" width={48} height={48} className="h-12 w-12" />
                  <span className="flex-1 font-semibold">{itemName(itemId)}</span>
                  <span className="text-sm tabular-nums text-bark/80">
                    {quantity} {where}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={close} className={secondary}>
            Not now
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** AQUAUI-3: each fish keeps its own way of swimming for as long as the page is open. */
function Tank({ fish, random }: { fish: readonly AquariumFish[]; random: () => number }) {
  const box = useRef<HTMLDivElement>(null);
  const pictures = useRef(new Map<string, HTMLImageElement>());
  const swimmers = useRef<Map<string, Swimmer> | null>(null);
  const still = calm();

  /** The box as it is now; a browser that hasn't laid it out yet gets a phone's. */
  const size = () => ({ width: box.current?.clientWidth || 360, height: box.current?.clientHeight || 450 });
  const draw = () => {
    for (const [id, swimmer] of swimmers.current ?? []) {
      const picture = pictures.current.get(id);
      if (picture) picture.style.transform = drawn(swimmer);
    }
  };

  // Before the first paint, so no fish ever shows in the corner. One added later swims in from a side.
  useLayoutEffect(() => {
    const before = swimmers.current;
    swimmers.current = new Map(fish.map(({ id }, n) => [id, still ? resting(n, fish.length, size()) : (before?.get(id) ?? startSwimming(n, size(), random, before !== null))]));
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the fish change
  }, [fish, still]);

  useEffect(() => {
    if (still) return;
    let last: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      // Coming back to the game after a while isn't one giant stroke.
      const seconds = Math.min((now - (last ?? now)) / 1000, 0.05);
      last = now;
      const tank = size();
      for (const [id, swimmer] of swimmers.current!) swimmers.current!.set(id, swim(swimmer, tank, seconds, random));
      draw();
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one loop for as long as the page is open
  }, [still]);

  const inIt = kindsIn(fish).map((k) => `${k.quantity} ${itemName(k.itemId)}`);
  return (
    <div
      ref={box}
      role="img"
      aria-label={inIt.length ? `Your aquarium, with ${inIt.join(", ")}` : "Your aquarium, empty"}
      data-testid="tank"
      className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-linear-to-b from-sky-400 to-blue-700 shadow-sm ring-4 ring-blue-900/20"
    >
      {fish.length === 0 && <p className="absolute inset-0 flex items-center justify-center font-rounded text-lg font-bold text-white">No fish yet.</p>}
      {fish.map(({ id, itemId }) => (
        <img
          key={id}
          ref={(el) => {
            if (el) pictures.current.set(id, el);
            else pictures.current.delete(id);
          }}
          src={itemIcon(itemId)}
          alt=""
          width={FISH_SIZE}
          height={FISH_SIZE}
          style={{ width: FISH_SIZE, height: FISH_SIZE }}
          className="absolute left-0 top-0 max-w-none will-change-transform"
        />
      ))}
    </div>
  );
}
