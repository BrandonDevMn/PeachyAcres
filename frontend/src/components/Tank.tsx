import { type FishId, numberText } from "@shared/fish";
import { itemName } from "@shared/items";
import type { AquariumFish } from "@shared/types";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { scaleOf } from "../frame";
import { AQUARIUM_PICTURES, itemIcon } from "../icons";
import { calm } from "../motion";
import { FISH_SIZE, type Swimmer, drawn, resting, startSwimming, swim, waterIn } from "../swim";
import { FishFacts, FishLine, factsOf } from "./FishFacts";
import Sheet from "./Sheet";

// The tank and the fish swimming in it, docs/ux/aquarium.md: the player's own, or a guildmate's to look at (GUILDUI-10).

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

/** AQUAUI-10: how far from a fish's middle a tap still finds it: half as far again as its nose. */
const REACH = FISH_SIZE * 0.75;

export type Kinds = { itemId: FishId; quantity: number }[];
/** The tank's fish by kind, in the order they came. */
export const kindsIn = (fish: readonly AquariumFish[]): Kinds => [...new Set(fish.map((f) => f.itemId))].map((itemId) => ({ itemId, quantity: fish.filter((f) => f.itemId === itemId).length }));

/** AQUAUI-3: each fish keeps its own way of swimming for as long as the page is open. */
export default function Tank({ fish, whose = "Your", random = Math.random, paused = false, full = false, onTakeOut }: {
  fish: readonly AquariumFish[];
  /** "Your", or "Goose's" (GUILDUI-10). */
  whose?: string;
  random?: () => number;
  paused?: boolean;
  full?: boolean;
  /** AQUAUI-10: with this, a tapped fish can go back to the Bag. */
  onTakeOut?: (itemId: FishId) => void;
}) {
  const [asked, setAsked] = useState<FishId | null>(null);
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

  /** AQUAUI-10: the fish nearest to the finger, if it's near one at all. */
  const tap = (e: React.MouseEvent) => {
    const at = box.current!.getBoundingClientRect();
    const scale = scaleOf(box.current);
    const [x, y] = [(e.clientX - at.left) / scale, (e.clientY - at.top) / scale];
    const near = fish
      .map(({ id, itemId }) => ({ itemId, away: Math.hypot(swimmers.current!.get(id)!.x - x, swimmers.current!.get(id)!.y - y) }))
      .sort((a, b) => a.away - b.away)[0];
    if (near && near.away <= REACH) setAsked(near.itemId);
  };

  const inIt = kindsIn(fish).map((k) => `${k.quantity} ${itemName(k.itemId)}`);
  return (
    <>
    <div
      ref={box}
      role="img"
      onClick={tap}
      aria-label={inIt.length ? `${whose} aquarium, with ${inIt.join(", ")}` : `${whose} aquarium, empty`}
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
      {/* For VoiceOver and a keyboard, which can't catch one swimming by. */}
      <ul className="sr-only" aria-label="The fish in it">
        {kindsIn(fish).map(({ itemId }) => (
          <li key={itemId}>
            <button type="button" onClick={() => setAsked(itemId)}>
              About {itemName(itemId)}
            </button>
          </li>
        ))}
      </ul>
      {asked && <AboutFish fish={asked} over={full} onTakeOut={onTakeOut} onClosed={() => setAsked(null)} />}
    </>
  );
}

/** AQUAUI-10: what a fish in the tank is. */
function AboutFish({ fish, over, onTakeOut, onClosed }: { fish: FishId; over: boolean; onTakeOut?: (itemId: FishId) => void; onClosed: () => void }) {
  return (
    <Sheet labelledBy="about-fish" over={over} onClosed={onClosed}>
      {(close) => (
        <>
          <span className="mx-auto flex h-36 w-36 items-center justify-center rounded-2xl bg-peach-100/60">
            <img src={itemIcon(fish)} alt="" width={112} height={112} className="h-28 w-28 [image-rendering:pixelated]" />
          </span>
          <p className="mt-3 text-sm font-semibold tabular-nums text-bark/70">No. {numberText(fish)}</p>
          <h2 id="about-fish" className="font-rounded text-xl font-bold">
            {itemName(fish)}
          </h2>
          <FishLine fish={fish} />
          <FishFacts facts={factsOf(fish)} />
          <div className="mt-4 flex flex-col gap-2">
            {onTakeOut && (
              <button
                type="button"
                onClick={() => {
                  close();
                  onTakeOut(fish);
                }}
                className="min-h-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500"
              >
                Take out
              </button>
            )}
            <button type="button" onClick={close} className="min-h-11 w-full rounded-xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600">
              Close
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
