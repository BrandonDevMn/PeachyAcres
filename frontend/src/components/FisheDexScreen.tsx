import { balance } from "@shared/balance";
import { FISH_SET_IDS, FISHE_DEX, type FishId, type FishSet, numberText, rarityOf, setOf } from "@shared/fish";
import { itemName } from "@shared/items";
import { peachies } from "@shared/money";
import { MONTH_NAMES } from "@shared/months";
import { type CSSProperties, useEffect, useState, useSyncExternalStore } from "react";
import { getFish } from "../api";
import { itemIcon } from "../icons";
import { known, onKnown, remember } from "../known";
import { RARITY_COLOR, RARITY_NAME } from "../rarity";
import { lineFor } from "../wiki/lines";
import Sheet from "./Sheet";

// The Fishe-dex, docs/ux/fishe-dex.md: every fish, filled in as they're found.

type Season = Exclude<FishSet, "core">;
const setName = (set: FishSet) => (set === "core" ? "Core" : MONTH_NAMES[set]);
const SECTIONS = FISH_SET_IDS.map((set) => ({ set, fish: FISHE_DEX.filter((f) => setOf(f) === set) as FishId[] }));
const SHOWING = ["All", "Missing", "In the pond now"] as const;
type Showing = (typeof SHOWING)[number];

/** Its picture, or its dark shape until they've had one. */
function Picture({ fish, had, size }: { fish: FishId; had: boolean; size: string }) {
  return <img src={itemIcon(fish)} alt="" draggable={false} className={`${size} [image-rendering:pixelated] ${had ? "" : "dex-shape"}`} />;
}

function Rarity({ fish }: { fish: FishId }) {
  const rarity = rarityOf(fish)!;
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold">
      <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: RARITY_COLOR[rarity] }} />
      {RARITY_NAME[rarity]}
    </span>
  );
}

const Line = ({ fish }: { fish: FishId }) => <p className="flex min-h-12 items-center justify-center italic">{lineFor(`item:${fish}`)}</p>;

/** DEX-5: one fish, with the way to the ones beside it on the page. */
function Entry({ fish, had, order, onTurn, onClosed }: { fish: FishId; had: boolean; order: readonly FishId[]; onTurn: (to: FishId) => void; onClosed: () => void }) {
  const at = order.indexOf(fish);
  const set = setOf(fish)!;
  const facts: [string, React.ReactNode][] = [
    ["Rarity", <Rarity key="rarity" fish={fish} />],
    had ? ["Set", setName(set)] : ["In the pond", set === "core" ? "All year" : `Only in ${setName(set)}`],
    ...(had ? ([["Gill pays", peachies(balance.shops.buys.gill[fish])]] as [string, React.ReactNode][]) : []),
  ];
  const arrow = (label: string, sign: string, to: FishId | undefined) => (
    <button type="button" aria-label={label} disabled={!to} onClick={() => to && onTurn(to)} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-peach-100 text-2xl font-bold text-peach-600 active:opacity-70 disabled:opacity-40">
      <span aria-hidden="true">{sign}</span>
    </button>
  );
  return (
    <Sheet labelledBy="dex-entry" onClosed={onClosed}>
      {(close) => (
        <>
          <div className="flex items-center justify-between gap-2">
            {arrow("The one before", "‹", order[at - 1])}
            <span className="flex h-36 w-36 items-center justify-center rounded-2xl bg-peach-100/60">
              <Picture fish={fish} had={had} size="h-28 w-28" />
            </span>
            {arrow("The next one", "›", order[at + 1])}
          </div>
          <div aria-live="polite">
            <p className="mt-3 text-sm font-semibold tabular-nums text-bark/70">No. {numberText(fish)}</p>
            <h2 id="dex-entry" className="font-rounded text-xl font-bold">{had ? itemName(fish) : "???"}</h2>
            {had ? <Line fish={fish} /> : <p className="flex min-h-12 items-center justify-center">You haven't found this one yet.</p>}
          </div>
          <dl className="mt-2 flex min-h-24 flex-col gap-1 text-left">
            {facts.map(([what, value]) => (
              <div key={what} className="flex justify-between gap-3 border-t border-bark/10 pt-1">
                <dt className="text-bark/70">{what}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <button type="button" onClick={close} autoFocus className="mt-4 min-h-11 w-full rounded-xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600">
            Close
          </button>
        </>
      )}
    </Sheet>
  );
}

/** DEX-6: the first of a fish. A tap outside does nothing, so tapping away at the pond can't miss it. */
export function FirstFish({ fish, onClosed }: { fish: FishId; onClosed: () => void }) {
  const glow = { "--rarity": RARITY_COLOR[rarityOf(fish)!], boxShadow: "0 0 28px 4px var(--rarity)" } as CSSProperties;
  return (
    <Sheet labelledBy="first-fish" stay onClosed={onClosed}>
      {(close) => (
        <>
          <span data-testid="first-fish" style={glow} className="relative mx-auto mt-4 block h-40 w-40 rounded-3xl border-4 bg-card [border-color:var(--rarity)]">
            <span className="absolute inset-0 flex items-center justify-center"><Picture fish={fish} had={false} size="h-32 w-32" /></span>
            <span className="dex-fill absolute inset-0 flex items-center justify-center"><Picture fish={fish} had size="h-32 w-32" /></span>
          </span>
          <div className="dex-after mt-6 flex flex-col items-center gap-1">
            <p className="text-sm font-semibold tabular-nums text-bark/70">No. {numberText(fish)}</p>
            <h2 id="first-fish" className="font-rounded text-2xl font-bold">{itemName(fish)}</h2>
            <p className="font-semibold text-orchard">Added to your Fishe-dex!</p>
            <Rarity fish={fish} />
            <Line fish={fish} />
          </div>
          <button type="button" onClick={close} className="mt-3 min-h-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500">
            Close
          </button>
        </>
      )}
    </Sheet>
  );
}

export default function FisheDexScreen({ month, onOffline }: { month?: Season; onOffline: () => void }) {
  const list = useSyncExternalStore(onKnown, () => known<FishId[]>("fish"));
  const [showing, setShowing] = useState<Showing>("All");
  const [open, setOpen] = useState<FishId | null>(null);
  useEffect(() => {
    let gone = false;
    getFish()
      .then((f) => remember("fish", f.had))
      .catch(() => !gone && onOffline());
    return () => {
      gone = true;
    };
  }, []);
  if (!list) return <p className="py-6 text-center text-bark/70">Loading…</p>;

  const had = new Set(list);
  const shown = SECTIONS.map(({ set, fish }) => ({
    set,
    all: fish,
    fish: showing === "All" ? fish : showing === "Missing" ? fish.filter((f) => !had.has(f)) : set === "core" || set === month ? fish : [],
  })).filter((s) => s.fish.length > 0);
  const order = shown.flatMap((s) => s.fish);

  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Found so far" className="rounded-xl bg-card px-3 py-2 shadow-sm ring-1 ring-bark/10">
        <p className="mb-1 text-center font-rounded text-lg font-bold tabular-nums">
          {had.size} of {FISHE_DEX.length}
        </p>
        <div role="progressbar" aria-label="Fish found" aria-valuemin={0} aria-valuemax={FISHE_DEX.length} aria-valuenow={had.size} className="h-2 overflow-hidden rounded-full bg-peach-100">
          <div className="h-full rounded-full bg-orchard transition-[width]" style={{ width: `${(had.size / FISHE_DEX.length) * 100}%` }} />
        </div>
      </section>

      <div role="group" aria-label="Which fish" className="-mx-3 flex shrink-0 gap-2 overflow-x-auto px-3 py-1">
        {SHOWING.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={showing === name}
            onClick={() => setShowing(name)}
            className={`min-h-11 min-w-11 shrink-0 rounded-xl px-3 text-sm font-semibold ring-1 ${showing === name ? "bg-peach-600 text-white ring-peach-600" : "bg-card text-bark ring-peach-600/25"}`}
          >
            {name}
          </button>
        ))}
      </div>

      {shown.length === 0 && <p className="rounded-xl bg-card px-3 py-6 text-center font-semibold ring-1 ring-bark/10">You've found every fish there is!</p>}
      {shown.map(({ set, all, fish }) => (
        <section key={set} aria-label={setName(set)} className="rounded-xl bg-card p-2 shadow-sm ring-1 ring-bark/10">
          <div className="flex items-baseline justify-between px-1 pb-1">
            <h2 className="font-rounded text-lg font-bold">{setName(set)}</h2>
            <span className="text-sm font-semibold tabular-nums text-bark/70">
              {all.filter((f) => had.has(f)).length} of {all.length}
            </span>
          </div>
          <ul className="grid grid-cols-4 gap-1">
            {fish.map((f) => (
              <li key={f}>
                <button
                  type="button"
                  aria-label={`Number ${numberText(f)}, ${had.has(f) ? itemName(f) : "not found yet"}`}
                  onClick={() => setOpen(f)}
                  className="flex h-full min-h-11 w-full flex-col items-center rounded-xl p-1 active:bg-peach-100"
                >
                  <Picture fish={f} had={had.has(f)} size="h-12 w-12" />
                  <span className="text-xs tabular-nums text-bark/70">{numberText(f)}</span>
                  <span className="text-xs font-semibold leading-tight">{had.has(f) ? itemName(f) : "???"}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {open && <Entry fish={open} had={had.has(open)} order={order} onTurn={setOpen} onClosed={() => setOpen(null)} />}
    </div>
  );
}
