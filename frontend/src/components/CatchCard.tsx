import { type Rarity, RARITIES } from "@shared/fish";
import { type ItemId, itemName } from "@shared/items";
import type { CSSProperties } from "react";
import { CARD_BACK, itemIcon } from "../icons";
import { RARITY_COLOR, RARITY_NAME, withA } from "../rarity";

/** A catch, face down until it's flipped. The fish is in the Bag already. */
export interface Catch {
  /** Which cast it was, so each one gets a fresh card. */
  id: number;
  fish: ItemId;
  rarity: Rarity;
  flipped: boolean;
  /** What to say once it's over: "Got one! You caught a Trout!" */
  line: string;
}

/** FISHUI-2, FISHUI-3: the card, glowing in its rarity's color, the rarer the wider, and what it says beside it. */
export default function CatchCard({ caught, onFlip }: { caught: Catch; onFlip: () => void }) {
  const { fish, rarity, flipped, line } = caught;
  const rank = RARITIES.indexOf(rarity);
  const style = { "--rarity": RARITY_COLOR[rarity], "--glow": `${10 + rank * 5}px` } as CSSProperties;
  const face = "catch-face absolute inset-0 flex items-center justify-center rounded-xl border-4 [border-color:var(--rarity)]";
  return (
    <div data-testid="catch-card" data-rarity={rarity} data-flipped={flipped} style={style} className="flex w-full items-center justify-center gap-5 px-2">
      <button
        type="button"
        onClick={onFlip}
        disabled={flipped}
        aria-label={flipped ? `${itemName(fish)}, ${RARITY_NAME[rarity]}` : `Flip over ${withA(RARITY_NAME[rarity])} catch`}
        className={`catch-card relative h-28 w-[84px] shrink-0 rounded-xl ${flipped ? "catch-flipped" : "catch-waiting"}`}
      >
        <span className="catch-turn absolute inset-0">
          <span className={`${face} bg-peach-100`}>
            <img src={CARD_BACK} alt="" draggable={false} className="h-full w-full rounded-lg object-cover" />
          </span>
          {/* Only once it's flipped, so nothing gives the fish away early. */}
          <span className={`${face} catch-front bg-card`}>{flipped && <img src={itemIcon(fish)} alt="" width={72} height={72} className="h-18 w-18 [image-rendering:pixelated]" />}</span>
        </span>
      </button>
      <p className="min-w-0 flex-1 text-left font-semibold leading-snug">
        <span className="mb-1 flex items-center gap-1.5 font-rounded text-lg font-bold">
          <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-full [background:var(--rarity)]" />
          {RARITY_NAME[rarity]}
        </span>
        {flipped ? line : "Something's on the line! Tap to see it."}
      </p>
    </div>
  );
}
