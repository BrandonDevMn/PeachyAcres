import { type ItemId, type InventoryItem, itemName } from "@shared/items";
import { toolInfo } from "@shared/tools";
import type { PlayerStats, RecipeView, WorkbenchResponse } from "@shared/types";
import { useEffect, useRef, useState } from "react";
import { craftItem, getInventory, getWorkbench } from "../api";
import { itemIcon, menuIcon } from "../icons";
import { toolLine } from "../itemInfo";
import { known, remember } from "../known";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// The workbench, docs/ux/workbench.md (CRAFTUI): a grid of recipes, and a sheet that makes one. The
// server decides what a craft takes and gives (docs/design/crafting.md).

/** CRAFTUI-4: the hop, the knocks and the pop (index.css, craft-*). */
export const CRAFT_MS = 1500;

const calm = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600";

const needsOf = (r: RecipeView) => Object.entries(r.needs) as [ItemId, number][];
const have = (items: readonly InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;

/** What's in the way of a craft: "1 more Stone", "10 energy", or null when nothing is. */
export function missing(r: RecipeView, items: readonly InventoryItem[], energy: number): string | null {
  const short = needsOf(r).filter(([id, n]) => have(items, id) < n);
  if (short.length) return short.map(([id, n]) => `${n - have(items, id)} more ${itemName(id)}`).join(" and ");
  return energy < r.energy ? `${r.energy} energy` : null;
}

interface Props {
  /** The Bag; null until it's read. */
  items: InventoryItem[] | null;
  energy: number | undefined;
  onStats: (stats: PlayerStats) => void;
  onItems: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  onWalter: () => void;
}

export default function WorkbenchScreen(props: Props) {
  const { items, energy = 0, onItems, onOffline, onWalter } = props;
  const [bench, setBench] = useState(() => known<WorkbenchResponse>("workbench"));
  const [fresh, setFresh] = useState(false);
  const [open, setOpen] = useState<RecipeView | null>(null);

  useEffect(() => {
    Promise.all([getWorkbench(), getInventory()])
      .then(([w, i]) => {
        setBench(remember("workbench", w));
        onItems(i);
        setFresh(true);
      })
      .catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!bench || !items) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Dusting off the workbench…
      </p>
    );
  }
  if (!bench.built) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
        <p className="font-semibold">No workbench yet.</p>
        <p className="text-bark/80">Walter Wall can build you one.</p>
        <button type="button" onClick={onWalter} className={primary}>
          Visit Walter
        </button>
      </div>
    );
  }

  return (
    <>
      <ul aria-label="Recipes" className="grid grid-cols-2 gap-3">
        {bench.recipes.map((r) => {
          const why = missing(r, items, energy);
          return (
            <li key={r.itemId}>
              <button type="button" onClick={() => setOpen(r)} className={`flex h-full w-full flex-col items-center gap-1 rounded-lg border-4 bg-card p-3 text-center shadow-sm ${why ? "border-peach-100" : "border-orchard"}`}>
                <img src={itemIcon(r.itemId)} alt="" width={96} height={96} className={`h-24 w-24 rounded-md bg-peach-100 ${why ? "opacity-50 grayscale" : ""}`} />
                <span className="font-rounded font-bold leading-tight">{itemName(r.itemId)}</span>
                <span className={`text-sm leading-tight ${why ? "text-bark/80" : "font-semibold text-orchard"}`}>{why ? `Needs ${why}` : "Ready to craft"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <RecipeSheet {...props} items={items} energy={energy} recipe={open} fresh={fresh} onClosed={() => setOpen(null)} />}
    </>
  );
}

function RecipeSheet({ recipe, items, energy, fresh, onStats, onItems, onOffline, onToast, onClosed }: Omit<Props, "items" | "energy"> & { recipe: RecipeView; items: InventoryItem[]; energy: number; fresh: boolean; onClosed: () => void }) {
  const [step, setStep] = useState<"recipe" | "crafting" | "made">("recipe");
  const [refusal, setRefusal] = useState<string | null>(null);
  const skip = useRef<(() => void) | null>(null);
  const showing = useRef(true);
  useEffect(() => {
    showing.current = true;
    return () => {
      showing.current = false;
    };
  }, []);

  const name = itemName(recipe.itemId);
  const tool = toolInfo(recipe.itemId);
  const why = missing(recipe, items, energy);
  const parts = needsOf(recipe);

  const craft = async () => {
    setStep("crafting");
    setRefusal(null);
    const scene = new Promise<void>((done) => {
      skip.current = done;
      window.setTimeout(done, calm() ? 0 : CRAFT_MS);
    });
    try {
      const [answer] = await Promise.all([craftItem(recipe.itemId), scene]);
      if (answer.kind === "done") {
        onStats(answer.answer.stats);
        onItems(answer.answer.items);
        setStep("made");
        // Closed before the tool popped up: the toast says it instead.
        if (!showing.current) onToast?.({ icon: itemIcon(recipe.itemId), text: `+1 ${name}` });
      } else {
        setRefusal(answer.message);
        setStep("recipe");
        onItems(await getInventory()); // the Bag changed elsewhere: show what's really there
      }
    } catch {
      onOffline();
    }
  };

  return (
    <Sheet labelledBy="recipe-title" onClosed={onClosed}>
      {(close) => (
        <div className="flex flex-col items-center gap-4">
          {step === "crafting" ? (
            <>
              <h2 id="recipe-title" className="font-rounded text-xl font-bold">
                Making a {name}…
              </h2>
              <button type="button" aria-label="Skip" onClick={() => skip.current?.()} className="relative flex h-44 w-full items-end justify-center overflow-hidden rounded-2xl bg-peach-100">
                <img src={menuIcon("workbench")} alt="" width={144} height={144} className="craft-knock h-36 w-36" />
                {parts.map(([id], i) => (
                  <img key={id} src={itemIcon(id)} alt="" width={48} height={48} style={{ "--from": i ? "110px" : "-110px", left: `calc(50% - ${i ? 0 : 48}px)` } as React.CSSProperties} className="craft-hop absolute bottom-24 h-12 w-12" />
                ))}
              </button>
            </>
          ) : step === "made" ? (
            <>
              <img src={itemIcon(recipe.itemId)} alt="" width={144} height={144} className="craft-pop h-36 w-36 rounded-2xl bg-peach-100" />
              <h2 id="recipe-title" role="status" className="font-rounded text-xl font-bold">
                You made a {name}!
              </h2>
              <button type="button" disabled={why !== null} onClick={() => void craft()} className={primary}>
                Craft another
              </button>
              {why && <p className="text-sm text-bark/80">You need {why} for another.</p>}
              <button type="button" onClick={close} className={secondary}>
                Done
              </button>
            </>
          ) : (
            <>
              <img src={itemIcon(recipe.itemId)} alt="" width={96} height={96} className="h-24 w-24 rounded-md bg-peach-100" />
              <h2 id="recipe-title" className="font-rounded text-xl font-bold">
                {name}
              </h2>
              {tool && <p className="text-sm text-bark/80">{toolLine(tool)}</p>}
              <ul aria-label="Ingredients" className="flex justify-center gap-3">
                {parts.map(([id, n]) => {
                  const got = have(items, id);
                  return (
                    <li key={id} className={`flex w-28 flex-col items-center gap-1 rounded-md border-4 p-2 ${got < n ? "border-peach-100" : "border-orchard"}`}>
                      <img src={itemIcon(id)} alt="" width={48} height={48} className="h-12 w-12" />
                      <span className="text-sm font-semibold">{itemName(id)}</span>
                      <span aria-label={`You have ${got} of ${n}`} className={`font-bold tabular-nums ${got < n ? "text-red-700" : "text-orchard"}`}>
                        {got} / {n}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <button type="button" disabled={why !== null || !fresh} onClick={() => void craft()} className={primary}>
                Craft · {recipe.energy} energy
              </button>
              {(refusal ?? why) && <p role="status" className="text-sm text-bark/80">{refusal ?? `You need ${why}.`}</p>}
              <button type="button" onClick={close} className={secondary}>
                Not now
              </button>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
