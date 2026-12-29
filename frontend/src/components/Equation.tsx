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
  nameOf = itemName,
}: {
  needs: readonly (readonly [ItemId, number])[];
  energy: number;
  makes: ItemId;
  have: (id: ItemId) => number;
  energyNow: number;
  /** What a thing it takes is called, when more than that one will do. */
  nameOf?: (id: ItemId) => string;
}) {
  const parts = [
    ...needs.map(([id, n]) => ({ key: id as string, icon: itemIcon(id), n, short: have(id) < n, words: `${n} ${nameOf(id)}` })),
    ...(energy === 0 ? [] : [{ key: "energy", icon: statIcon("energy"), n: energy, short: energyNow < energy, words: `${energy} energy` }]), // CRAFT-9
  ];
  // ALCHUI-2: three things to put in only fit a pop-up when everything is a little smaller, and so do a rune's long numbers.
  const small = needs.length > 2 || parts.map((p) => p.n).join("").length > 6;
  return (
    <span role="img" aria-label={`${parts.map((p) => p.words).join(" + ")} = ${itemName(makes)}`} className={`flex items-center font-rounded font-bold tabular-nums ${small ? "gap-1 text-base" : "gap-1.5 text-lg"}`}>
      {parts.map((p, i) => (
        <Fragment key={p.key}>
          {i > 0 && <span className="text-bark/60">+</span>}
          <span className={`flex items-center gap-1 ${p.short ? "text-red-700" : ""}`}>
            {p.n}
            <img src={p.icon} alt="" width={36} height={36} className={`shrink-0 rounded-md bg-peach-100 ${small ? "h-6 w-6" : "h-9 w-9"}`} />
          </span>
        </Fragment>
      ))}
      <span className="text-bark/60">=</span>
      <img src={itemIcon(makes)} alt="" width={48} height={48} className={`shrink-0 rounded-md bg-peach-100 ${small ? "h-9 w-9" : "h-12 w-12"}`} />
    </span>
  );
}
