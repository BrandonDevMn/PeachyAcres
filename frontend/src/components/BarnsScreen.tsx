import type { BarnsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { getBarns } from "../api";
import { barnIcon, menuIcon } from "../icons";
import MenuItemRow from "./MenuItemRow";

// Barns, docs/specs/045-carpenter-and-barns.md: the list on the farm, and one barn's page with its
// 4 stalls and the feeding trough. Animals and feed come in a later spec.

const filled = (stalls: readonly unknown[]) => stalls.filter((s) => s !== null).length;

export function BarnsScreen({ onOpen, onOffline }: { onOpen: (barn: number) => void; onOffline: () => void }) {
  const [list, setList] = useState<BarnsResponse | null>(null);
  useEffect(() => {
    getBarns().then(setList).catch(onOffline);
  }, [onOffline]);
  if (!list) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Opening the barn doors…
      </p>
    );
  }
  return (
    <ul aria-label="Your barns" className="flex flex-col gap-3">
      {list.barns.map((b) => (
        <li key={b.barn}>
          <MenuItemRow iconSrc={menuIcon("barns")} name={`Barn ${b.barn}`} description={`${filled(b.stalls)} of ${b.stalls.length} stalls`} onClick={() => onOpen(b.barn)} />
        </li>
      ))}
    </ul>
  );
}

export function BarnScreen({ barn, onOffline }: { barn: number; onOffline: () => void }) {
  const [list, setList] = useState<BarnsResponse | null>(null);
  useEffect(() => {
    getBarns().then(setList).catch(onOffline);
  }, [onOffline]);
  const view = list?.barns.find((b) => b.barn === barn);
  if (!view) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Opening the barn doors…
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label="Stalls" className="grid grid-cols-2 gap-3">
        {view.stalls.map((_, i) => (
          <li key={i} className="flex flex-col items-center gap-1 rounded-2xl bg-card p-3 shadow-sm">
            <img src={barnIcon("stall")} alt="" width={96} height={96} className="h-24 w-24 rounded-xl bg-peach-100" />
            <span className="font-semibold">Stall {i + 1}</span>
            <span className="text-sm text-bark/70">Empty stall</span>
          </li>
        ))}
      </ul>
      <section aria-labelledby="trough" className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <img src={barnIcon("trough")} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
        <div>
          <h2 id="trough" className="font-rounded text-lg font-bold">
            Feeding trough
          </h2>
          <p className="text-bark/70">{view.trough === 0 ? "Empty" : `${view.trough} feed`}</p>
        </div>
      </section>
      <p className="text-center text-bark/70">Animals are coming soon.</p>
    </div>
  );
}
