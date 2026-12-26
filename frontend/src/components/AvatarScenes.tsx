import { type Avatar, DEFAULT_AVATAR, clothesIn } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { createContext, useContext, useEffect, useState } from "react";
import { useWornArmor } from "../avatarArt";
import { MOVE_MS } from "../avatarMoves";
import { type PersonIcon, itemIcon } from "../icons";
import { calm } from "../motion";
import { TOWN_LOOKS } from "../townLooks";
import { TOOL_USE_EVENT, type UsedTool } from "../toolUse";
import AvatarFigure from "./AvatarFigure";

// Where avatars stand inside a page's picture: the action stages (docs/ux/avatar.md AVATAR-23) and the shops (AVATAR-24).

/** The player's own outfit, for whatever has to know what's worn. The app gives it. */
export const OutfitContext = createContext<Avatar>(DEFAULT_AVATAR);
/** AVATAR-28: what can leave the Bag: all but the last one of something worn. */
export function useSpare<I extends InventoryItem>(items: readonly I[]): I[] {
  const worn: readonly string[] = clothesIn(useContext(OutfitContext));
  return items.map((i) => (worn.includes(i.itemId) ? { ...i, quantity: i.quantity - 1 } : i)).filter((i) => i.quantity > 0);
}

const shadow = "absolute bottom-[3%] h-[5%] w-[13%] -translate-x-1/2 rounded-[50%] bg-black/25";

/** When a swing lands, of the whole move (avatarMoves.ts). */
const LANDS_AT = 0.64;
const TARGET = { mining: "stone", foraging: "oak-wood" } as const;
const CHIPS = [[-150, 1], [-118, 1.25], [-90, 1], [-58, 1.3], [-28, 0.9]] as const;

/** AVATAR-23: the player's farmer at work, and what it works on. */
export function ActionStage({ skill, avatar, items }: { skill: "fishing" | "mining" | "foraging"; avatar: Avatar; items: readonly InventoryItem[] | null }) {
  const armor = useWornArmor(items);
  // What it hits, shaking, or its line in the water, once the tool lands.
  const [hit, setHit] = useState(0);
  useEffect(() => {
    let timer = 0;
    const kinds: Record<typeof skill, UsedTool> = { fishing: "fishing-pole", mining: "pickaxe", foraging: "axe" };
    const used = (e: Event) => {
      if ((e as CustomEvent<UsedTool>).detail !== kinds[skill] || calm()) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setHit((n) => n + 1), MOVE_MS * LANDS_AT);
    };
    window.addEventListener(TOOL_USE_EVENT, used);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(TOOL_USE_EVENT, used);
    };
  }, [skill]);
  const left = skill === "fishing" ? 30 : 42;
  return (
    <div data-testid="action-stage" data-hits={hit} className="absolute inset-0 overflow-hidden">
      <span aria-hidden="true" className={shadow} style={{ left: `${left}%` }} />
      {skill === "fishing" ? (
        hit > 0 && (
          <svg key={hit} aria-hidden="true" data-testid="stage-line" viewBox="0 0 300 100" className="stage-cast absolute inset-0 h-full w-full">
            <path d="M136 60 Q160 18 196 53" pathLength={1} fill="none" stroke="#fffdf8" strokeWidth={0.8} />
            <ellipse cx={196} cy={54} rx={7} ry={2} fill="none" stroke="#fffdf8" strokeWidth={0.8} />
            <ellipse cx={196} cy={54} rx={12} ry={3.4} fill="none" stroke="#fffdf8" strokeWidth={0.5} />
          </svg>
        )
      ) : (
        <div aria-hidden="true" className="absolute bottom-[4%] left-[50.5%] w-[11%]">
          <img key={hit} data-testid="stage-target" src={itemIcon(TARGET[skill])} alt="" width={48} height={48} className={`w-full [image-rendering:pixelated] ${hit ? "stage-hit" : ""}`} />
          {hit > 0 && CHIPS.map(([angle, far]) => <i key={`${hit}:${angle}`} className={`stage-chip absolute top-[30%] left-[18%] h-1 w-1 ${skill === "mining" ? "bg-[#ffd76a]" : "bg-[#e9b872]"}`} style={{ "--turn": `${angle}deg`, "--far": `${far * 1.6}rem` } as React.CSSProperties} />)}
        </div>
      )}
      <div className="absolute bottom-[4%] h-[104%] -translate-x-1/2" style={{ left: `${left}%` }}>
        <AvatarFigure avatar={avatar} armor={armor} acts label="Your farmer" className="h-full" />
      </div>
    </div>
  );
}

/** AVATAR-24: you and the shopkeeper in the shop, facing each other. */
export function ShopScene({ person, avatar, items }: { person: PersonIcon; avatar: Avatar; items: readonly InventoryItem[] | null }) {
  const armor = useWornArmor(items);
  return (
    <div data-testid="shop-scene" className="absolute inset-0 overflow-hidden">
      {[32, 68].map((left) => (
        <span key={left} aria-hidden="true" className={shadow} style={{ left: `${left}%` }} />
      ))}
      <div className="absolute bottom-[4%] left-[32%] h-[96%] -translate-x-1/2">
        <AvatarFigure avatar={avatar} armor={armor} className="h-full" />
      </div>
      <div className="absolute bottom-[4%] left-[68%] h-[96%] -translate-x-1/2">
        <div className="h-full -scale-x-100">
          <AvatarFigure key={person} avatar={TOWN_LOOKS[person]} armor={null} className="h-full" />
        </div>
      </div>
    </div>
  );
}
