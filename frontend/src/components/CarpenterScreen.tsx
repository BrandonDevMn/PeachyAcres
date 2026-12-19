import { type InventoryItem, itemName } from "@shared/items";
import type { BarnsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { buildBarn, getBarns, getInventory } from "../api";
import { WALTER_SAYS } from "../carpenter";
import { itemIcon, menuIcon, personIcon } from "../icons";
import ConfirmDialog from "./ConfirmDialog";
import type { Toast } from "./Toasts";

// Walter McHammer builds barns, docs/specs/045-carpenter-and-barns.md: his line, then the next
// barn with what it costs and what you have; Build asks first. The server decides everything.

const COST_ITEMS = ["oak-wood", "stone", "gold"] as const;
const n = (x: number) => x.toLocaleString("en-US");

export default function CarpenterScreen({
  onItems,
  onOffline,
  onToast,
  random = Math.random,
}: {
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  random?: () => number;
}) {
  const [barns, setBarns] = useState<BarnsResponse | null>(null);
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [greeting] = useState(() => WALTER_SAYS.greetings[Math.floor(random() * WALTER_SAYS.greetings.length)]!);

  const load = () =>
    Promise.all([getBarns(), getInventory()])
      .then(([b, i]) => {
        setBarns(b);
        setItems(i);
      })
      .catch(onOffline);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  useEffect(() => {
    if (items) onItems?.(items);
  }, [items, onItems]);

  if (!barns || !items) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Walter is sharpening his pencil…
      </p>
    );
  }

  const next = barns.barns.length + 1;
  const have = (id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;
  const missing = COST_ITEMS.filter((id) => have(id) < barns.nextCost[id]);
  const short = missing.length > 0;
  const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";

  const build = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await buildBarn(next);
      if (answer.kind === "built") {
        const { items: bag, ...list } = answer.answer;
        setBarns(list);
        setItems(bag);
        setSaid(WALTER_SAYS.built);
        onToast?.({ icon: menuIcon("barns"), text: `Barn ${next} built` });
      } else {
        setSaid(WALTER_SAYS.short);
        await load();
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <div className="flex items-center gap-3">
          <img src={personIcon("walter")} alt={WALTER_SAYS.name} width={112} height={112} className="h-28 w-28 shrink-0 rounded-2xl bg-peach-100" />
          <div>
            <p className="font-rounded text-lg font-bold">{WALTER_SAYS.name}</p>
            <p className="text-sm text-bark/70">Carpenter</p>
          </div>
        </div>
        <p data-testid="walter-says" aria-live="polite" className="relative rounded-2xl bg-peach-100 p-3 font-semibold">
          <span aria-hidden="true" className="absolute -top-1.5 left-12 h-3 w-3 rotate-45 bg-peach-100" />
          {said ?? (short ? WALTER_SAYS.short : greeting)}
        </p>
      </div>

      <section aria-labelledby="build" className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <div className="flex items-center gap-3">
          <img src={menuIcon("barns")} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100" />
          <div>
            <h2 id="build" className="font-rounded text-lg font-bold">
              Build Barn {next}
            </h2>
            <p className="text-sm text-bark/70">4 stalls and a feeding trough</p>
          </div>
        </div>
        <ul aria-label="Barn cost" className="flex flex-col gap-2">
          {COST_ITEMS.map((id) => {
            const need = barns.nextCost[id];
            const got = have(id);
            return (
              <li key={id} className="flex items-center gap-3">
                <img src={itemIcon(id)} alt="" width={32} height={32} className="h-8 w-8 rounded-lg bg-peach-100" />
                <span className="flex-1 font-semibold">
                  {n(need)} {itemName(id)}
                </span>
                <span className={`text-sm tabular-nums ${got < need ? "font-semibold text-red-700" : "text-bark/70"}`}>
                  {got < need ? `You need ${n(need - got)} more` : `You have ${n(got)}`}
                </span>
              </li>
            );
          })}
        </ul>
        <button type="button" disabled={short || busy} onClick={() => setAsking(true)} className={primary}>
          Build Barn {next}
        </button>
      </section>

      {asking && (
        <ConfirmDialog
          tone="normal"
          title={`Build Barn ${next}?`}
          text={`Build Barn ${next} for ${n(barns.nextCost["oak-wood"])} Oak Wood, ${n(barns.nextCost.stone)} Stone and ${n(barns.nextCost.gold)} Gold?`}
          confirmLabel="Build"
          cancelLabel="Not now"
          onConfirm={() => {
            setAsking(false);
            void build();
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  );
}
