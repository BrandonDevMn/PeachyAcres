import { type ItemId, itemName } from "@shared/items";
import { Fragment } from "react";
import { itemIcon, statIcon } from "../icons";

// A recipe as an equation, CRAFTUI-2: pictures and numbers on one line, "2 wood + 3 stone + 10 energy =
// a Stone Axe". VoiceOver hears it in words. A number there isn't enough for is red.
export default function Equation({
  needs,
  energy,
  makes,
  have,
  energyNow,
}: {
  needs: readonly (readonly [ItemId, number])[];
  energy: number;
  makes: ItemId;
  have: (id: ItemId) => number;
  energyNow: number;
}) {
  const parts = [
    ...needs.map(([id, n]) => ({ key: id as string, icon: itemIcon(id), n, short: have(id) < n, words: `${n} ${itemName(id)}` })),
    { key: "energy", icon: statIcon("energy"), n: energy, short: energyNow < energy, words: `${energy} energy` },
  ];
  return (
    <span role="img" aria-label={`${parts.map((p) => p.words).join(" + ")} = ${itemName(makes)}`} className="flex items-center gap-1.5 font-rounded text-lg font-bold tabular-nums">
      {parts.map((p, i) => (
        <Fragment key={p.key}>
          {i > 0 && <span className="text-bark/60">+</span>}
          <span className={`flex items-center gap-1 ${p.short ? "text-red-700" : ""}`}>
            {p.n}
            <img src={p.icon} alt="" width={36} height={36} className="h-9 w-9 rounded-md bg-peach-100" />
          </span>
        </Fragment>
      ))}
      <span className="text-bark/60">=</span>
      <img src={itemIcon(makes)} alt="" width={48} height={48} className="h-12 w-12 rounded-md bg-peach-100" />
    </span>
  );
}
