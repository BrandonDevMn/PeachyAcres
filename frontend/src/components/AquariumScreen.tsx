import type { FishId } from "@shared/fish";
import { isFish } from "@shared/fish";
import { type InventoryItem, itemName } from "@shared/items";
import type { AquariumFish, AquariumResponse } from "@shared/types";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { addFish, getAquarium, getInventory, removeFish } from "../api";
import { AQUARIUM_PICTURES, itemIcon } from "../icons";
import { known, remember } from "../known";
import { FISH_SIZE, type Swimmer, drawn, resting, startSwimming, swim, waterIn } from "../swim";
import Sheet, { sheetBody, sheetList } from "./Sheet";
import type { Toast } from "./Toasts";

// The aquarium, docs/ux/aquarium.md (AQUAUI): two buttons, and the tank with the player's fish swimming in it.
// The server says which fish are in it (docs/design/aquarium.md); where they swim is only here.

const calm = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600 disabled:text-stone-600 disabled:ring-stone-300";
/** AQUAUI-2: the two buttons over the tank. */
const pill = "flex min-h-12 items-center justify-center gap-2 !rounded-full shadow-sm";
/** A round button on the water. */
const round = "flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-bark shadow-md active:bg-peach-100";
const Glyph = ({ d }: { d: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/** AQUAUI-8: where each bubble starts across the tank, how big it is, how far it sways, how long it takes and when it first goes. */
const BUBBLES = [
  { left: 9, size: 20, sway: 10, seconds: 13, wait: 0 },
  { left: 13, size: 12, sway: -7, seconds: 13, wait: 0.9 },
  { left: 11, size: 9, sway: 8, seconds: 13, wait: 1.7 },
  { left: 17, size: 15, sway: -9, seconds: 19, wait: 7 },
  { left: 86, size: 18, sway: -10, seconds: 16, wait: 3.5 },
  { left: 89, size: 11, sway: 7, seconds: 16, wait: 4.3 },
  { left: 84, size: 9, sway: -6, seconds: 16, wait: 5.2 },
  { left: 80, size: 13, sway: 9, seconds: 21, wait: 11 },
] as const;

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
        <Tank fish={fish} random={random} paused={full} />
        <button type="button" aria-label="Full screen" onClick={() => setFull(true)} className={`${round} absolute bottom-3 right-3`}>
          <Glyph d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
        </button>
      </div>
      {full && <FullTank fish={fish} random={random} onClose={() => setFull(false)} />}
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
function Tank({ fish, random, paused = false, full = false }: { fish: readonly AquariumFish[]; random: () => number; paused?: boolean; full?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const pictures = useRef(new Map<string, HTMLImageElement>());
  const swimmers = useRef<Map<string, Swimmer> | null>(null);
  const still = calm();

  /** The water in the box as it is now; a browser that hasn't laid it out yet gets a phone's. */
  const size = () => waterIn({ width: box.current?.clientWidth || 360, height: box.current?.clientHeight || 430 }, full ? 832 / 1827 : 1145 / 1313);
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
    if (still || paused) return;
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
  }, [still, paused]);

  const inIt = kindsIn(fish).map((k) => `${k.quantity} ${itemName(k.itemId)}`);
  return (
    <div
      ref={box}
      role="img"
      aria-label={inIt.length ? `Your aquarium, with ${inIt.join(", ")}` : "Your aquarium, empty"}
      data-testid="tank"
      className={`tank relative w-full overflow-hidden bg-sky-500 h-full ${full ? "" : "rounded-3xl shadow-md ring-2 ring-white/80"}`}
    >
      <img src={full ? AQUARIUM_PICTURES.tall : AQUARIUM_PICTURES.tank} alt="" decoding="sync" className="absolute inset-0 h-full w-full object-cover object-bottom" />
      {!still &&
        !paused &&
        BUBBLES.map(({ left, size: across, sway, seconds, wait }) => (
          <img key={left} src={AQUARIUM_PICTURES.bubble} alt="" width={across} height={across} className="bubble absolute bottom-[14%]" style={{ left: `${left}%`, animationDuration: `${seconds}s`, animationDelay: `${wait}s`, "--sway": `${sway}px` } as React.CSSProperties} />
        ))}
      {fish.length === 0 && <p className="absolute inset-0 flex items-center justify-center font-rounded text-lg font-bold text-white drop-shadow">No fish yet.</p>}
      {fish.map(({ id, itemId }) => (
        <img
          key={id}
          ref={(el) => {
            if (el) pictures.current.set(id, el);
            else pictures.current.delete(id);
          }}
          data-testid="fish"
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

/** AQUAUI-9: nothing but the tank. Drawn at the end of the document, as pop-ups are (DS-10). */
function FullTank({ fish, random, onClose }: { fish: readonly AquariumFish[]; random: () => number; onClose: () => void }) {
  const closer = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closer.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for as long as it's open
  }, []);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Your aquarium, full screen" className="fixed inset-0 z-50 mx-auto max-w-[440px]">
      <Tank fish={fish} random={random} full />
      <button ref={closer} type="button" aria-label="Close" onClick={onClose} className={`${round} absolute right-4 top-[calc(env(safe-area-inset-top)+0.75rem)]`}>
        <Glyph d="M6 6l12 12M18 6L6 18" />
      </button>
    </div>,
    document.body,
  );
}
