import { balance } from "@shared/balance";
import { type FishId, type FishSet, rarityOf, setOf } from "@shared/fish";
import { peachies } from "@shared/money";
import { MONTH_NAMES } from "@shared/months";
import type { ReactNode } from "react";
import { RARITY_COLOR, RARITY_NAME } from "../rarity";
import { lineFor } from "../wiki/lines";

// What a fish is, in the Fishe-dex (DEX-5) and the aquarium (AQUAUI-10).

export const setName = (set: FishSet) => (set === "core" ? "Core" : MONTH_NAMES[set]);

export function Rarity({ fish }: { fish: FishId }) {
  const rarity = rarityOf(fish)!;
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold">
      <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: RARITY_COLOR[rarity] }} />
      {RARITY_NAME[rarity]}
    </span>
  );
}

/** Its line (LIB-15). */
export const FishLine = ({ fish }: { fish: FishId }) => <p className="flex min-h-12 items-center justify-center italic">{lineFor(`item:${fish}`)}</p>;

export type FishFact = readonly [what: string, value: ReactNode];
export const factsOf = (fish: FishId): FishFact[] => [
  ["Rarity", <Rarity key="rarity" fish={fish} />],
  ["Set", setName(setOf(fish)!)],
  ["Gill pays", peachies(balance.shops.buys.gill[fish])],
];

export const FishFacts = ({ facts }: { facts: readonly FishFact[] }) => (
  <dl className="mt-2 flex min-h-24 flex-col gap-1 text-left">
    {facts.map(([what, value]) => (
      <div key={what} className="flex justify-between gap-3 border-t border-bark/10 pt-1">
        <dt className="text-bark/70">{what}</dt>
        <dd className="font-semibold">{value}</dd>
      </div>
    ))}
  </dl>
);
