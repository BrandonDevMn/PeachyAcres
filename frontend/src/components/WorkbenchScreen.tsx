import { foodInfo, isDrink } from "@shared/food";
import { type ItemId, type InventoryItem, itemName } from "@shared/items";
import { RUNE_TIERS, type RuneId, runeOf, runeTier, spellInfo } from "@shared/magic";
import { isWood, swapName } from "@shared/swaps";
import { TOOL_TIERS, tierWord, toolInfo } from "@shared/tools";
import type { CraftRequest, PlayerStats, RecipeView, WorkbenchResponse } from "@shared/types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cookItem, craftItem, getInventory, getKitchen, getMagicTable, getWorkbench, makeMagic } from "../api";
import { withEnergy } from "../energy";
import { itemIcon, menuIcon } from "../icons";
import { gainText, runeLine, spellLine, toolLine } from "../itemInfo";
import { known, remember } from "../known";
import { calm } from "../motion";
import { choicesOf, haveFor, mixOf, pickOf, using } from "../swap";
import Equation from "./Equation";
import FishChoice from "./FishChoice";
import HowMany from "./HowMany";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// The Workbench and the Kitchen, docs/ux/workbench.md (CRAFTUI), and the magic table's scrolls and runes (docs/ux/magic.md): recipes as equations, and a pop-up that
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
  /** COOK-2, CRAFT-9, MAGIC-11: `pick` is what goes in, for a recipe with a choice; `quantity` how many to make. */
  make: (itemId: ItemId, pick?: CraftRequest["with"], quantity?: number) => ReturnType<typeof craftItem>;
}
const WORKBENCH: Place = { id: "workbench", loading: "Dusting off the workbench…", none: "No workbench yet.", verb: "Craft", seller: "Walter Wall can build you one.", heading: "Alchemy and magic", read: getWorkbench, make: craftItem };
const KITCHEN: Place = { id: "kitchen", loading: "Warming up the stove…", none: "No kitchen yet.", verb: "Cook", seller: "Walter Wall can build you one.", heading: "Recipes", read: getKitchen, make: cookItem };
const MAGIC: Place = { id: "magic-table", loading: "Polishing the crystal…", none: "No magic table yet.", verb: "Make", seller: "Brewce Charmwell sells them.", heading: "Spell scrolls", read: getMagicTable, make: (itemId, pick) => makeMagic(itemId, pick) };

/** CRAFTUI-4: the hop, the knocks and the pop (index.css, craft-*). */
export const CRAFT_MS = 1500;

const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600";

const needsOf = (r: RecipeView) => Object.entries(r.needs) as [ItemId, number][];
const have = (items: readonly InventoryItem[], id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;

/** "a Stone Axe", "an Iron Axe", "Scrambled Eggs". */
const oneOf = (id: ItemId) => ((foodInfo(id) && id !== "health-potion") || id === "paper" || id === "wood-planks" || toolInfo(id)?.kind === "armor" ? itemName(id) : `${/^[AEIOU]/.test(itemName(id)) ? "an" : "a"} ${itemName(id)}`);

/** The tier a recipe stands under: cutting a Diamond stands with what Diamonds make. */
const tierOf = (id: ItemId) => (id === "diamond" ? "diamond" : toolInfo(id)?.tier);

/** CRAFTUI-2: the recipes under their tier's heading; food has none. */
const groupsOf = (recipes: readonly RecipeView[], heading: string) => {
  const groups = TOOL_TIERS.map((tier) => {
    const own = recipes.filter((r) => tierOf(r.itemId) === tier);
    return { title: `${tierWord(tier)} tools and armor`, recipes: own };
  });
  const planks = recipes.filter((r) => r.itemId === "wood-planks");
  // MAGICUI-6: the runes have a section of their own.
  return [{ title: "Planks", recipes: planks }, { title: heading, recipes: recipes.filter((r) => !tierOf(r.itemId) && !runeOf(r.itemId) && !planks.includes(r)) }, ...groups].filter((g) => g.recipes.length > 0);
};

/** MAGIC-11: a mix's fish go by what they all are. */
const nameIn = (r: RecipeView, id: ItemId) => (r.swap?.mix && id === r.swap.item ? swapName(r.swap) : itemName(id));

/** What's in the way of a craft: "1 more Stone", "10 energy", or null when nothing is. */
export function missing(r: RecipeView, items: readonly InventoryItem[], energy: number): string | null {
  const short = needsOf(r).filter(([id, n]) => haveFor(r, items, id) < n);
  if (short.length) return short.map(([id, n]) => `${n - haveFor(r, items, id)} more ${r.swap?.for.includes(id) ? swapName(r.swap) : itemName(id)}`).join(" and ");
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

/** MAGICUI-1, MAGICUI-6: `children` is the enchanting, between the scrolls and the runes. */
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
            {group.recipes.map((recipe) => (
              <RecipeRow key={recipe.itemId} place={place} recipe={recipe} items={items} energy={energy} onOpen={setOpen} />
            ))}
          </ul>
        </section>
      ))}
      {props.children?.({ items, energy, fresh })}
      <Runes place={place} recipes={bench.recipes.filter((r) => runeOf(r.itemId))} items={items} energy={energy} onOpen={setOpen} />
      {open && <RecipeSheet {...props} items={items} energy={energy} recipe={open} fresh={fresh} onClosed={() => setOpen(null)} />}
    </>
  );
}

interface RowsProps {
  place: Place;
  items: InventoryItem[];
  energy: number;
  onOpen: (recipe: RecipeView) => void;
}
/** CRAFTUI-2: a recipe's name over its equation, and what's in the way. */
function RecipeRow({ place, recipe, items, energy, onOpen }: RowsProps & { recipe: RecipeView }) {
  const r = using(recipe, pickOf(recipe, items));
  const why = missing(r, items, energy);
  return (
    <li>
      <button type="button" onClick={() => onOpen(recipe)} className={`flex w-full flex-col gap-1 rounded-lg border-4 bg-card px-2 py-2 text-left shadow-sm ${why ? "border-peach-100" : "border-orchard"}`}>
        <span className="font-rounded font-bold leading-tight">{itemName(r.itemId)}</span>
        <Equation needs={needsOf(r)} energy={r.energy} makes={r.itemId} have={(id) => haveFor(r, items, id)} energyNow={energy} nameOf={(id) => nameIn(r, id)} />
        <span className={`text-sm leading-tight ${why ? "text-bark/80" : "font-semibold text-orchard"}`}>{why ? `Needs ${why}` : `Ready to ${place.verb.toLowerCase()}`}</span>
      </button>
    </li>
  );
}

/** MAGICUI-6: the runes to make, one tier at a time. */
function Runes({ recipes, ...row }: RowsProps & { recipes: readonly RecipeView[] }) {
  const [tier, setTier] = useState<number>(RUNE_TIERS[0]);
  if (recipes.length === 0) return null;
  return (
    <section aria-labelledby="recipes-runes" className="flex flex-col gap-2">
      <h2 id="recipes-runes" className="font-rounded text-lg font-bold">
        Runes
      </h2>
      <div role="radiogroup" aria-label="Which tier?" className="flex gap-2">
        {RUNE_TIERS.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={t === tier} onClick={() => setTier(t)} className={`min-h-11 flex-1 rounded-xl px-3 font-semibold ${t === tier ? "bg-peach-600 text-white" : "bg-card text-peach-600 ring-2 ring-peach-600"}`}>
            Tier {t}
          </button>
        ))}
      </div>
      <ul aria-label={`Tier ${tier} runes`} className="flex flex-col gap-2">
        {recipes
          .filter((r) => runeTier(r.itemId as RuneId) === tier)
          .map((recipe) => (
            <RecipeRow key={recipe.itemId} recipe={recipe} {...row} />
          ))}
      </ul>
    </section>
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

  const mix = mixOf(recipe, items);
  const rune = runeOf(recipe.itemId);
  /** CRAFT-9: planks come many at a time. */
  const many = Math.min(asked.most ?? 1, pick ? have(items, pick) : 0);
  const [made, setMade] = useState(1);

  const craft = async (count = 1) => {
    setMade(count);
    setStep("crafting");
    setRefusal(null);
    const scene = new Promise<void>((done) => {
      skip.current = done;
      window.setTimeout(done, calm() ? 0 : CRAFT_MS);
    });
    try {
      const [answer] = await Promise.all([place.make(recipe.itemId, mix ?? (asked.swap && pick), asked.most && count), scene]);
      if (answer.kind === "done") {
        onStats(answer.answer.stats);
        onItems(answer.answer.items);
        setStep("made");
        // Closed before the tool popped up: the toast says it instead.
        if (!showing.current) onToast?.({ icon: itemIcon(recipe.itemId), text: `+${count.toLocaleString("en-US")} ${name}` });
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
                You made {asked.most ? `${made.toLocaleString("en-US")} ${name}` : oneOf(recipe.itemId)}!
              </h2>
              <button type="button" disabled={short} onClick={asked.most ? () => setStep("recipe") : withEnergy(energy, recipe.energy, () => void craft())} className={primary}>
                {place.verb} {asked.most ? "more" : "another"}
              </button>
              {why && <p className="text-sm text-bark/80">You need {why} for {asked.most ? "more" : "another"}.</p>}
              <button type="button" onClick={close} className={secondary}>
                Done
              </button>
            </>
          ) : (
            <>
              <h2 id="recipe-title" className="font-rounded text-xl font-bold">
                Make {oneOf(recipe.itemId)}?
              </h2>
              <Equation needs={parts} energy={recipe.energy} makes={recipe.itemId} have={(id) => haveFor(recipe, items, id)} energyNow={energy} nameOf={(id) => nameIn(recipe, id)} />
              {!asked.swap?.mix && <FishChoice choices={choices} pick={pick} items={items} what={isWood(asked.swap?.item) ? "wood" : "fish"} onPick={setPicked} />}
              {mix && <p className="text-center text-sm text-bark/80">Uses {(Object.entries(mix) as [ItemId, number][]).map(([id, n]) => `${n} ${itemName(id)}`).join(", ").replace(/, ([^,]*)$/, " and $1")}</p>}
              {asked.most && <p className="text-center text-sm text-bark/80">Any wood makes 1 plank each, for no energy.</p>}
              {rune && <p className="text-center text-sm text-bark/80">{runeLine(rune)}</p>}
              {tool && <p className="text-sm text-bark/80">{toolLine(tool)}</p>}
              {spell && <p className="text-sm text-bark/80">{spellLine(spell)}</p>}
              {food && <p className="text-sm text-bark/80">{isDrink(recipe.itemId) ? "Drinking" : "Eating"} it gives {gainText(food)}</p>}
              {asked.most && many > 0 ? (
                <HowMany key={pick} max={many} name={name}>
                  {(n) => (
                    <button type="button" disabled={!n || !fresh} onClick={() => void craft(n!)} className={primary}>
                      {place.verb}
                      {n ? ` ${n.toLocaleString("en-US")}` : ""}
                    </button>
                  )}
                </HowMany>
              ) : (
                <button type="button" disabled={short || !fresh} onClick={withEnergy(energy, recipe.energy, () => void craft())} className={primary}>
                  {place.verb}
                  {recipe.energy ? ` · ${recipe.energy} energy` : ""}
                </button>
              )}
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
