import { balance } from "@shared/balance";
import { itemName } from "@shared/items";
import { useState } from "react";
import { MINI_PICTURES, itemIcon } from "../../icons";
import { OPEN, SIDE, SWINGS, digOver, glints, hit, newDig, uncovered } from "../../miniGames/dig";
import { digScore } from "../../miniGames/score";
import { playSound } from "../../sound";
import { Behind, type MiniGameProps, Top, useAfter } from "./shared";

// Dig Site, docs/design/mini-games.md MINI-9: crack the rock and uncover what's under it before the swings run out.

/** How long what's left in the rock shows, and a finished dig. */
export const LEFT_MS = 1600;
const FINDS = balance.miniGames.rounds.finds;
/** What can lie in the rock. Only to look at: none of it is given (MINI-2). */
const THINGS = ["coal", "copper-ore", "iron-ore", "gold-ore", "uncut-diamond"] as const;
const LOOKS = ["whole", "cracked", "badly cracked", "open"];

export default function DigSite({ paused, score, onScore, onOver }: MiniGameProps) {
  const [dig, setDig] = useState(() => newDig(FINDS, Math.random));
  const [last, setLast] = useState({ tile: -1, n: 0 });
  const over = digOver(dig);
  const found = uncovered(dig).length;
  useAfter(over && !paused, LEFT_MS, onOver);

  const swing = (tile: number) => {
    if (paused || over || dig.cracks[tile]! >= OPEN) return;
    void playSound("mining");
    const next = hit(dig, tile);
    onScore(digScore(uncovered(next).length, FINDS, next.swings));
    setLast({ tile, n: last.n + 1 });
    setDig(next);
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      <Behind src={MINI_PICTURES.wall} />
      <Top>
        <span className="flex justify-between gap-2">
          <span>
            {dig.swings} of {SWINGS} swings left
          </span>
          <span role="status">
            Found {found} of {FINDS} · {score}
          </span>
        </span>
      </Top>
      <div className="absolute inset-x-3 top-1/2 -translate-y-1/2">
        <div className="grid overflow-hidden rounded-xl bg-[#4a1a12] shadow-lg ring-4 ring-[#34241c]" style={{ gridTemplateColumns: `repeat(${SIDE}, minmax(0, 1fr))` }}>
          {dig.cracks.map((cracks, tile) => {
            const open = cracks >= OPEN;
            const find = dig.under[tile] ?? null;
            const thing = find === null ? null : THINGS[find % THINGS.length]!;
            const shows = open || (over && find !== null);
            return (
              <button
                key={tile}
                type="button"
                aria-label={`Row ${Math.floor(tile / SIDE) + 1}, column ${(tile % SIDE) + 1}: ${LOOKS[cracks]}${open && thing ? `, ${itemName(thing)}` : glints(dig, tile) ? ", something glints" : ""}`}
                aria-disabled={open || over}
                onPointerDown={() => swing(tile)}
                onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && swing(tile)}
                className="relative aspect-square min-h-11 min-w-11 touch-none active:transform-none"
              >
                {!open && (
                  <img key={last.tile === tile ? last.n : 0} src={MINI_PICTURES.rock[cracks]} alt="" draggable={false} className={`pointer-events-none absolute inset-0 h-full w-full ${last.tile === tile ? "mini-knock" : ""} ${shows ? "opacity-40" : ""}`} />
                )}
                {shows && thing && (
                  <span className={`pointer-events-none absolute inset-1 flex items-center justify-center ${open ? "mini-knock" : "opacity-60"}`}>
                    <img src={itemIcon(thing)} alt="" draggable={false} className="h-full w-full object-contain [image-rendering:pixelated]" />
                  </span>
                )}
                {!over && glints(dig, tile) && (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="mini-glint pointer-events-none absolute inset-[18%] h-[64%] w-[64%]">
                    <path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="#ffe08a" stroke="#34241c" strokeWidth={1} />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
        <p className="mx-auto mt-4 w-fit rounded-xl bg-card/90 px-3 py-2 text-center text-sm font-semibold">{over ? (found === FINDS ? "That's everything!" : "Out of swings.") : "Crack the rock. Dig where it glints."}</p>
      </div>
    </div>
  );
}
