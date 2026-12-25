import { foodInfo, isDrink } from "@shared/food";
import { type ItemId, type InventoryItem, itemName } from "@shared/items";
import { spellInfo } from "@shared/magic";
import { TOOL_TIERS, tierWord, toolInfo } from "@shared/tools";
import type { PlayerStats, RecipeView, WorkbenchResponse } from "@shared/types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cookItem, craftItem, getInventory, getKitchen, getMagicTable, getWorkbench, makeScroll } from "../api";
import { withEnergy } from "../energy";
import { itemIcon, menuIcon } from "../icons";
import { gainText, spellLine, toolLine } from "../itemInfo";
import { known, remember } from "../known";
import { calm } from "../motion";
import { choicesOf, pickOf, using } from "../swap";
import Equation from "./Equation";
import FishChoice from "./FishChoice";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// The Workbench and the Kitchen, docs/ux/workbench.md (CRAFTUI), and the magic table's scrolls (docs/ux/magic.md): recipes as equations, and a pop-up that
// makes one. The server decides what a craft takes and gives (docs/design/crafting.md, kitchen.md).

interface Place {
  id: "workbench" | "kitchen" | "magic-table";
  loading: string;
  none: string;
  /** Its button and its pop-up's words. */
  verb: "Craft" | "Cook" | "Make";
  /** Who has them. */
  seller: string;
  /** The heading over recipes with no tier. */
  heading: string;
  read: () => Promise<WorkbenchResponse>;
  /** COOK-2: `pick` is the fish that goes in, for a recipe with a choice. */
  make: (itemId: ItemId, pick?: ItemId) => ReturnType<typeof craftItem>;
}
const WORKBENCH: Place = { id: "workbench", loading: "Dusting off the workbench…", none: "No workbench yet.", verb: "Craft", seller: "Walter Wall can build you one.", heading: "Alchemy and magic", read: getWorkbench, make: (itemId) => craftItem(itemId) };
const KITCHEN: Place = { id: "kitchen", loading: "Warming up the stove…", none: "No kitchen yet.", verb: "Cook", seller: "Walter Wall can build you one.", heading: "Recipes", read: getKitchen, make: cookItem };
const MAGIC: Place = { id: "magic-table", loading: "Polishing the crystal…", none: "No magic table yet.", verb: "Make", seller: "Brewce Charmwell sells them.", heading: "Spell scrolls", read: getMagicTable, make: (itemId) => makeScroll(itemId) };

/** CRAFTUI-4: the hop, the knocks and the pop (index.css, craft-*). */
export const CRAFT_MS = 1500;

const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600";

const needsOf = (r: RecipeView) => Object.entries(r.needs) as [ItemId, number][];
const have = (items: readonly InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;

/** "a Stone Axe", "an Iron Axe", "Scrambled Eggs". */
const oneOf = (id: ItemId) => ((foodInfo(id) && id !== "health-potion") || id === "paper" || toolInfo(id)?.kind === "armor" ? itemName(id) : `${/^[AEIOU]/.test(itemName(id)) ? "an" : "a"} ${itemName(id)}`);

/** The tier a recipe stands under: cutting a Diamond stands with what Diamonds make. */
const tierOf = (id: ItemId) => (id === "diamond" ? "diamond" : toolInfo(id)?.tier);

/** CRAFTUI-2: the recipes under their tier's heading; food has none. */
const groupsOf = (recipes: readonly RecipeView[], heading: string) => {
  const groups = TOOL_TIERS.map((tier) => {
    const own = recipes.filter((r) => tierOf(r.itemId) === tier);
    return { title: `${tierWord(tier)} ${own.every((r) => toolInfo(r.itemId)?.kind === "armor") ? "armor" : "tools and armor"}`, recipes: own };
  });
  return [{ title: heading, recipes: recipes.filter((r) => !tierOf(r.itemId)) }, ...groups].filter((g) => g.recipes.length > 0);
};

/** What's in the way of a craft: "1 more Stone", "10 energy", or null when nothing is. */
export function missing(r: RecipeView, items: readonly InventoryItem[], energy: number): string | null {
  const short = needsOf(r).filter(([id, n]) => have(items, id) < n);
  if (short.length) return short.map(([id, n]) => `${n - have(items, id)} more ${r.swap?.for.includes(id) ? "Common fish" : itemName(id)}`).join(" and ");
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
/** The player as the page has them: the Bag, and the energy. */
export interface AtTable {
  items: InventoryItem[];
  energy: number;
  fresh: boolean;
}

export default function WorkbenchScreen(props: Props) {
  return <CraftingScreen {...props} place={WORKBENCH} />;
}
export function KitchenScreen(props: Props) {
  return <CraftingScreen {...props} place={KITCHEN} />;
}

/** MAGICUI-1: `children` is the enchanting, under the scrolls. */
export function ScrollsScreen(props: Props & { children: (at: AtTable) => ReactNode }) {
  return <CraftingScreen {...props} place={MAGIC} />;
}

function CraftingScreen(props: Props & { place: Place; children?: (at: AtTable) => ReactNode }) {
  const { place, items, energy = 0, onItems, onOffline, onWalter } = props;
  const [bench, setBench] = useState(() => known<WorkbenchResponse>(place.id));
  const [fresh, setFresh] = useState(false);
  const [open, setOpen] = useState<RecipeView | null>(null);

  useEffect(() => {
    Promise.all([place.read(), getInventory()])
      .then(([w, i]) => {
        setBench(remember(place.id, w));
        onItems(i);
        setFresh(true);
      })
      .catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!bench || !items) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        {place.loading}
      </p>
    );
  }
  if (!bench.built) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-center shadow-sm">
        <p className="font-semibold">{place.none}</p>
        <p className="text-bark/80">{place.seller}</p>
        <button type="button" onClick={onWalter} className={primary}>
          Visit {place.seller.split(" ")[0]}
        </button>
      </div>
    );
  }

  return (
    <>
      {groupsOf(bench.recipes, place.heading).map((group) => (
        <section key={group.title} aria-labelledby={`recipes-${group.title}`} className="flex flex-col gap-2">
          <h2 id={`recipes-${group.title}`} className="font-rounded text-lg font-bold">
            {group.title}
          </h2>
          <ul aria-label={group.title} className="flex flex-col gap-2">
            {group.recipes.map((recipe) => {
              const r = using(recipe, pickOf(recipe, items));
              const why = missing(r, items, energy);
              return (
                <li key={r.itemId}>
                  <button type="button" onClick={() => setOpen(recipe)} className={`flex w-full flex-col gap-1 rounded-lg border-4 bg-card px-2 py-2 text-left shadow-sm ${why ? "border-peach-100" : "border-orchard"}`}>
                    <span className="font-rounded font-bold leading-tight">{itemName(r.itemId)}</span>
                    <Equation needs={needsOf(r)} energy={r.energy} makes={r.itemId} have={(id) => have(items, id)} energyNow={energy} />
                    <span className={`text-sm leading-tight ${why ? "text-bark/80" : "font-semibold text-orchard"}`}>{why ? `Needs ${why}` : `Ready to ${place.verb.toLowerCase()}`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {props.children?.({ items, energy, fresh })}
      {open && <RecipeSheet {...props} items={items} energy={energy} recipe={open} fresh={fresh} onClosed={() => setOpen(null)} />}
    </>
  );
}

function RecipeSheet({ place, recipe: asked, items, energy, fresh, onStats, onItems, onOffline, onToast, onClosed }: Omit<Props, "items" | "energy"> & { place: Place; recipe: RecipeView; items: InventoryItem[]; energy: number; fresh: boolean; onClosed: () => void }) {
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

  const [picked, setPicked] = useState<ItemId | null>(null);
  const choices = choicesOf(asked, items);
  const pick = pickOf(asked, items, picked);
  const recipe = using(asked, pick);
  const name = itemName(recipe.itemId);
  const tool = toolInfo(recipe.itemId);
  const food = foodInfo(recipe.itemId);
  const spell = spellInfo(recipe.itemId);
  const why = missing(recipe, items, energy);
  const parts = needsOf(recipe);
  /** Materials only: too little energy opens DS-20's pop-up instead. */
  const short = missing(recipe, items, Infinity) !== null;

  const craft = async () => {
    setStep("crafting");
    setRefusal(null);
    const scene = new Promise<void>((done) => {
      skip.current = done;
      window.setTimeout(done, calm() ? 0 : CRAFT_MS);
    });
    try {
      const [answer] = await Promise.all([place.make(recipe.itemId, asked.swap && pick), scene]);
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
                Making {oneOf(recipe.itemId)}…
              </h2>
              <button type="button" aria-label="Skip" onClick={() => skip.current?.()} className="relative flex h-44 w-full items-end justify-center overflow-hidden rounded-2xl bg-peach-100">
                <img src={menuIcon(place.id)} alt="" width={144} height={144} className="craft-knock h-36 w-36" />
                {parts.map(([id], i) => (
                  <img key={id} src={itemIcon(id)} alt="" width={48} height={48} style={{ "--from": i ? "110px" : "-110px", left: `calc(50% - ${i ? 0 : 48}px)` } as React.CSSProperties} className="craft-hop absolute bottom-24 h-12 w-12" />
                ))}
              </button>
            </>
          ) : step === "made" ? (
            <>
              <img src={itemIcon(recipe.itemId)} alt="" width={144} height={144} className="craft-pop h-36 w-36 rounded-2xl bg-peach-100" />
              <h2 id="recipe-title" role="status" className="font-rounded text-xl font-bold">
                You made {oneOf(recipe.itemId)}!
              </h2>
              <button type="button" disabled={short} onClick={withEnergy(energy, recipe.energy, craft)} className={primary}>
                {place.verb} another
              </button>
              {why && <p className="text-sm text-bark/80">You need {why} for another.</p>}
              <button type="button" onClick={close} className={secondary}>
                Done
              </button>
            </>
          ) : (
            <>
              <h2 id="recipe-title" className="font-rounded text-xl font-bold">
                Make {oneOf(recipe.itemId)}?
              </h2>
              <Equation needs={parts} energy={recipe.energy} makes={recipe.itemId} have={(id) => have(items, id)} energyNow={energy} />
              <FishChoice choices={choices} pick={pick} items={items} onPick={setPicked} />
              {tool && <p className="text-sm text-bark/80">{toolLine(tool)}</p>}
              {spell && <p className="text-sm text-bark/80">{spellLine(spell)}</p>}
              {food && <p className="text-sm text-bark/80">{isDrink(recipe.itemId) ? "Drinking" : "Eating"} it gives {gainText(food)}</p>}
              <button type="button" disabled={short || !fresh} onClick={withEnergy(energy, recipe.energy, craft)} className={primary}>
                {place.verb} · {recipe.energy} energy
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
