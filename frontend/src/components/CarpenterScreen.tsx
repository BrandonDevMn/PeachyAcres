import { type InventoryItem, itemName } from "@shared/items";
import type { BarnsResponse, CoopsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { buildBarn, buildCoop, buildKennel, getBarns, getCoops, getDogs, getInventory } from "../api";
import { DOGS_SAY } from "../dogs";
import { WALTER_SAYS } from "../carpenter";
import { itemIcon, menuIcon } from "../icons";
import ConfirmDialog from "./ConfirmDialog";
import type { Toast } from "./Toasts";
import TownPage from "./TownPage";

// Walter Wall builds barns (docs/design/animals.md), coops (050-chicken-
// coops.md) and kennels (dogs.md): his line, then the next of each with what it costs and
// what you have; Build asks first. The server decides everything.

type CostItem = "oak-wood" | "stone" | "gold";
type Cost = Partial<Record<CostItem, number>>;
const THREE: readonly CostItem[] = ["oak-wood", "stone", "gold"];

/** The things Walter builds, all from the same three things. */
const BUILDS: readonly {
  Single: string;
  about: string;
  /** His own words about it. */
  says?: string;
  icon: string;
  built?: string;
  read: () => Promise<{ owned: number; next: Cost }>;
  build: (n: number) => Promise<{ kind: "built" | "done"; answer: { items: InventoryItem[] } } | { kind: "refused"; message: string }>;
}[] = [
  { Single: "Barn", about: "4 stalls and a feeding trough", icon: menuIcon("barns"), read: async () => { const b: BarnsResponse = await getBarns(); return { owned: b.barns.length, next: b.nextCost }; }, build: buildBarn },
  { Single: "Coop", about: "4 nest boxes and a feeding trough", icon: menuIcon("coops"), read: async () => { const c: CoopsResponse = await getCoops(); return { owned: c.coops.length, next: c.nextCost }; }, build: buildCoop },
  // docs/design/dogs.md: Walter's words are the user's.
  { Single: "Kennel", about: "4 dogs and a feeding trough", says: DOGS_SAY.walterShop, icon: menuIcon("kennels"), built: DOGS_SAY.walterBuilt, read: async () => { const d = await getDogs(); return { owned: d.kennels.length, next: d.nextCost }; }, build: buildKennel },
];
const n = (x: number) => x.toLocaleString("en-US");
/** "a, b and c". */
const and = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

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
  const [owned, setOwned] = useState<{ owned: number; next: Cost }[] | null>(null);
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [asking, setAsking] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [greeting] = useState(() => WALTER_SAYS.greetings[Math.floor(random() * WALTER_SAYS.greetings.length)]!);

  const load = () =>
    Promise.all([Promise.all(BUILDS.map((k) => k.read())), getInventory()])
      .then(([o, i]) => {
        setOwned(o);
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

  if (!owned || !items) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Walter is sharpening his pencil…
      </p>
    );
  }

  const have = (id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;
  const shortOf = (k: number) => THREE.some((id) => have(id) < (owned[k]!.next[id] ?? 0));
  // His short line when nothing can be built yet.
  const short = owned.every((_, k) => shortOf(k));
  const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";

  const build = async (k: number) => {
    if (busy) return;
    setBusy(true);
    const kind = BUILDS[k]!;
    const n = owned[k]!.owned + 1;
    try {
      const answer = await kind.build(n);
      if (answer.kind === "built" || answer.kind === "done") {
        setItems(answer.answer.items);
        setOwned(await Promise.all(BUILDS.map((b) => b.read())));
        setSaid(kind.built ?? WALTER_SAYS.built);
        onToast?.({ icon: kind.icon, text: `${kind.Single} ${n} built` });
      } else {
        setSaid(WALTER_SAYS.short);
        await load();
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const builds = (
    <div className="flex flex-col gap-4">
      {BUILDS.map((kind, k) => {
        const next = owned[k]!.owned + 1;
        const cost = owned[k]!.next;
        return (
          <section key={kind.Single} aria-labelledby={`build-${kind.Single}`} className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
            <div className="flex items-center gap-3">
              <img src={kind.icon} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100" />
              <div>
                <h2 id={`build-${kind.Single}`} className="font-rounded text-lg font-bold">
                  Build {kind.Single} {next}
                </h2>
                <p className="text-sm text-bark/70">{kind.about}</p>
                {kind.says && <p className="text-sm text-bark/70">{kind.says}</p>}
              </div>
            </div>
            <ul aria-label={`${kind.Single} cost`} className="flex flex-col gap-2">
              {THREE.map((id) => {
                const need = cost[id] ?? 0;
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
            <button type="button" disabled={shortOf(k) || busy} onClick={() => setAsking(k)} className={primary}>
              Build {kind.Single} {next}
            </button>
          </section>
        );
      })}

      {asking !== null && (
        <ConfirmDialog
          tone="normal"
          title={`Build ${BUILDS[asking]!.Single} ${owned[asking]!.owned + 1}?`}
          text={`Build ${BUILDS[asking]!.Single} ${owned[asking]!.owned + 1} for ${and(THREE.map((id) => `${n(owned[asking]!.next[id] ?? 0)} ${itemName(id)}`))}?`}
          confirmLabel="Build"
          cancelLabel="Not now"
          onConfirm={() => {
            const k = asking;
            setAsking(null);
            void build(k);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
    </div>
  );

  return <TownPage person="walter" name={WALTER_SAYS.name} line="Carpenter" says={said ?? (short ? WALTER_SAYS.short : greeting)} testId="walter-says" lines={WALTER_SAYS.greetings} onTalk={setSaid} random={random} tabs={[{ name: "Buy", content: builds }]} />;
}
