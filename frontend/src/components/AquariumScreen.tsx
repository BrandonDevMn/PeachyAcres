import type { FishId } from "@shared/fish";
import { isFish } from "@shared/fish";
import { type InventoryItem, itemName } from "@shared/items";
import type { AquariumResponse } from "@shared/types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { addFish, getAquarium, getInventory, removeFish } from "../api";
import { itemIcon } from "../icons";
import { known, remember } from "../known";
import FullScreen, { FullScreenButton } from "./FullScreen";
import HowMany from "./HowMany";
import Inventory from "./Inventory";
import ItemCard from "./ItemCard";
import Sheet, { sheetBody } from "./Sheet";
import Tank, { type Kinds, kindsIn } from "./Tank";
import type { Toast } from "./Toasts";

// The aquarium, docs/ux/aquarium.md (AQUAUI): two buttons, and the tank with the player's fish swimming in it.
// The server says which fish are in it (docs/design/aquarium.md); where they swim is only here.

const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600 disabled:text-stone-600 disabled:ring-stone-300";
/** AQUAUI-2: the two buttons over the tank. */
const pill = "flex min-h-12 items-center justify-center gap-2 !rounded-full shadow-sm";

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
  /** AQUAUI-4: the fish whose card is open, to add some. */
  const [adding, setAdding] = useState<Kinds[number] | null>(null);
  /** AQUAUI-9. */
  const [full, setFull] = useState(false);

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

  const move = async (what: "add" | "remove", itemId: FishId, n = 1) => {
    setReady(false);
    try {
      const result = await (what === "add" ? addFish(itemId, n) : removeFish(itemId));
      if (result.kind === "done") {
        const { items: bag, ...tank } = result.answer;
        setAquarium(remember("aquarium", tank));
        onItems(bag);
        onToast?.({ icon: itemIcon(itemId), text: what === "add" ? (n === 1 ? `${itemName(itemId)} is in the tank` : `${n} ${itemName(itemId)} are in the tank`) : `+1 ${itemName(itemId)}` });
      } else {
        onToast?.({ icon: itemIcon(itemId), text: result.message });
        await refresh(); // something changed elsewhere: show what's really there
      }
      setReady(true);
    } catch {
      onOffline();
    }
  };

  const takeOut = (itemId: FishId) => {
    if (ready) void move("remove", itemId);
  };
  const room = capacity - fish.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-col items-center gap-1.5">
        <p id="tank-count" className="text-center font-semibold tabular-nums text-bark/80">
          {fish.length} of {capacity} fish{cantAdd && ` · ${cantAdd}`}
        </p>
        <div role="progressbar" aria-labelledby="tank-count" aria-valuemin={0} aria-valuemax={capacity} aria-valuenow={fish.length} className="h-2.5 w-3/5 overflow-hidden rounded-full bg-peach-100">
          <div className="h-full rounded-full bg-sky-600 transition-[width] duration-500" style={{ width: `${(fish.length / capacity) * 100}%` }} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" aria-label="Add fish" aria-describedby="tank-count" disabled={!ready || !!cantAdd} onClick={() => setAsking("add")} className={`${primary} ${pill}`}>
          <span aria-hidden="true" className="text-xl leading-none">+</span> Add fish
        </button>
        <button type="button" aria-label="Remove fish" disabled={!ready || fish.length === 0} onClick={() => setAsking("remove")} className={`${secondary} ${pill}`}>
          <span aria-hidden="true" className="text-xl leading-none">−</span> Remove fish
        </button>
      </div>
      <div className="relative min-h-40 flex-1">
        <Tank fish={fish} random={random} paused={full} onTakeOut={takeOut} />
        <FullScreenButton onClick={() => setFull(true)} />
      </div>
      {full && (
        <FullScreen label="Your aquarium, full screen" onClose={() => setFull(false)}>
          <Tank fish={fish} random={random} full onTakeOut={takeOut} />
        </FullScreen>
      )}
      {asking === "add" && (
        <FishSheet title="Which fish do you want to add?" onClosed={() => setAsking(null)}>
          {(close) => (
            <Inventory
              label="Fish"
              items={inBag}
              onPick={(item) => {
                close();
                setAdding(item as Kinds[number]);
              }}
            />
          )}
        </FishSheet>
      )}
      {adding && (
        // AQUAUI-4: the same card as in the Bag, with how many to put in.
        <ItemCard item={adding} bag={items} onClosed={() => setAdding(null)}>
          {(close) => (
            <HowMany max={Math.min(adding.quantity, room)} name={itemName(adding.itemId)}>
              {(n) => (
                <button
                  type="button"
                  disabled={!ready || n === null}
                  onClick={() => {
                    close();
                    void move("add", adding.itemId, n!);
                  }}
                  className={primary}
                >
                  Add{n === null ? "" : ` ${n}`}
                </button>
              )}
            </HowMany>
          )}
        </ItemCard>
      )}
      {asking === "remove" && (
        <FishSheet title="Which fish do you want to remove?" onClosed={() => setAsking(null)}>
          {(close, once) => (
            <Inventory
              label="Fish"
              view="list"
              items={kindsIn(fish)}
              onPick={(item) =>
                once(() => {
                  close();
                  void move("remove", item.itemId as FishId);
                })
              }
              words={(item) => ({ name: itemName(item.itemId), line: `${item.quantity} in the tank`, label: `${itemName(item.itemId)}, ${item.quantity} in the tank` })}
            />
          )}
        </FishSheet>
      )}
    </div>
  );
}

function FishSheet({ title, onClosed, children }: { title: string; onClosed: () => void; children: (close: () => void, once: (go: () => void) => void) => ReactNode }) {
  const picked = useRef(false);
  /** One tap, one fish. */
  const once = (go: () => void) => {
    if (picked.current) return;
    picked.current = true;
    go();
  };
  return (
    <Sheet labelledBy="fish-title" onClosed={onClosed}>
      {(close) => (
        <div className={sheetBody}>
          <h2 id="fish-title" className="font-rounded text-xl font-bold">
            {title}
          </h2>
          {children(close, once)}
          <button type="button" onClick={close} className={secondary}>
            Not now
          </button>
        </div>
      )}
    </Sheet>
  );
}
