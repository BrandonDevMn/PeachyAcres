import { balance } from "@shared/balance";
import { DAIRY, dairyNeeds } from "@shared/creameries";
import { RARITIES, type Rarity, rarityOf } from "@shared/fish";
import { foodInfo } from "@shared/food";
import { type BagItemId, type InventoryItem, type ItemId, itemName } from "@shared/items";
import { POTIONS, potionNeeds } from "@shared/alchemy";
import { type RuneId, enchanted, runeOf, spellInfo } from "@shared/magic";
import { priceOf, toolPrice } from "@shared/selling";
import { isWood, swapName, swapOf } from "@shared/swaps";
import { SMELTS, smeltNeeds } from "@shared/smelting";
import { type OwnedTool, type Tool, tierWord, toolInfo } from "@shared/tools";
import { CATEGORIES, CATEGORY_NAME, type Category, categoryOf, gainText, originOf, runeLine, spellLine, toolLine } from "./itemInfo";
import { type Thing, nameOf } from "./enchanted";
import { readPhone, writePhone } from "./phoneStore";
import { RARITY_NAME } from "./rarity";

// What the inventory does with a list of items, docs/ux/inventory.md: finding, sorting and facts. No screen here.

export const SORTS = ["kind", "name", "most", "price", "rarity"] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_NAME: Record<Sort, string> = { kind: "By kind", name: "By name", most: "By count", price: "By price", rarity: "By rarity" };
export type View = "grid" | "list";

/** INV-3: with more items than this, there's a search box, the sort and the view. Claude's pick. */
export const TOOLS_FROM = 8;

/** INV-3: how the player last looked at items, the same everywhere. */
const LOOK = "inventory-look";
export interface Look {
  sort: Sort;
  view: View;
}
export function savedLook(): Look {
  const saved = readPhone<Partial<Look>>(LOOK);
  return { sort: SORTS.find((s) => s === saved?.sort) ?? "kind", view: saved?.view === "list" ? "list" : "grid" };
}
export const saveLook = (look: Look) => writePhone(LOOK, look);

/** TOWN-11: what this very tool sells for now, or null when nobody buys it. */
export function worthOf(tool: OwnedTool): number | null {
  const price = priceOf(tool.itemId);
  return price === null ? null : toolPrice(price, tool, enchanted(tool.itemId, tool.rune)!);
}

/** "Fish", "Tools"; Peachies are "Money". */
export const kindName = (id: BagItemId): string => {
  const category = categoryOf(id);
  return category ? CATEGORY_NAME[category] : "Money";
};

/** The second word on an item's label: a fish's rarity or a tool's tier. */
export function gradeOf(id: BagItemId): { text: string; rarity: Rarity | null } | null {
  const rarity = rarityOf(id);
  if (rarity) return { text: RARITY_NAME[rarity], rarity };
  const tool = toolInfo(id);
  return tool ? { text: tierWord(tool.tier), rarity: null } : null;
}

/** Where it comes from, without the rarity its label already says. */
export function placeOf(id: BagItemId): string {
  const rarity = rarityOf(id);
  const line = originOf(id);
  return rarity ? line.replace(`${RARITY_NAME[rarity]}. `, "") : line;
}

/** INV-6: what a tool does, with its enchantment (MAGICUI-5), or food gives, or null. */
export function doesOf(id: BagItemId, on?: RuneId | null): string | null {
  const tool = enchanted(id, on);
  if (tool) return toolLine(tool);
  const spell = spellInfo(id);
  if (spell) return spellLine(spell);
  const rune = runeOf(id);
  if (rune) return runeLine(rune);
  const food = foodInfo(id);
  return food ? gainText(food) : null;
}

/** INV-2: a list row's one line. */
export const lineOf = (id: BagItemId, on?: RuneId | null): string => doesOf(id, on) ?? gradeOf(id)?.text ?? kindName(id);

/** INV-5: every word typed starts a word of its name, category, tier or rarity ("ing" is an Ingot, not Fishing). */
export function matches(id: BagItemId, typed: string, name = itemName(id)): boolean {
  const words = `${name} ${kindName(id)} ${gradeOf(id)?.text ?? ""}`.toLowerCase().split(/\s+/);
  return typed.trim().toLowerCase().split(/\s+/).every((part) => words.some((word) => word.startsWith(part)));
}

/** INV-11: the categories with something in them, in the Bag's order. */
export const categoriesIn = (items: readonly InventoryItem[]): Category[] => CATEGORIES.filter((c) => items.some((i) => categoryOf(i.itemId) === c));

/** INV-4: sorted for showing. Ties keep the order they came in, the Bag's. */
export function sorted<T extends Thing>(items: readonly T[], sort: Sort): T[] {
  const kind = (i: InventoryItem) => {
    const category = categoryOf(i.itemId);
    return category ? CATEGORIES.indexOf(category) : -1;
  };
  const rank = (i: InventoryItem) => RARITIES.indexOf(rarityOf(i.itemId)!);
  const by: Record<Sort, (a: InventoryItem, b: InventoryItem) => number> = {
    kind: (a, b) => kind(a) - kind(b),
    name: (a, b) => nameOf(a).localeCompare(nameOf(b), "en"),
    most: (a, b) => b.quantity - a.quantity,
    price: (a, b) => (priceOf(b.itemId) ?? -1) - (priceOf(a.itemId) ?? -1),
    // The rarest first; what has no rarity goes last.
    rarity: (a, b) => rank(b) - rank(a),
  };
  return [...items].sort(by[sort]);
}

/** One thing a recipe takes; COOK-2's fish is any of the Common ones. */
export interface Need {
  name: string;
  icon: ItemId;
  n: number;
  /** Any of these will do. */
  ids: readonly string[];
}
const needsOf = (cost: Partial<Record<string, number>>): Need[] => Object.entries(cost).map(([id, n]) => ({ name: itemName(id as ItemId), icon: id as ItemId, n: n!, ids: [id] }));
/** COOK-2, ALCH-3, CRAFT-9, MAGIC-11: any Common fish goes where the recipe says Trout, and any wood where planks say Oak Wood. */
const anyOf = (makes: ItemId, needs: Need[]) => {
  const swap = swapOf(makes);
  return swap ? needs.map((need) => (need.icon === swap.item ? { ...need, name: isWood(swap.item) ? "Any wood" : swapName(swap), ids: swap.for } : need)) : needs;
};
const RECIPES: readonly { makes: ItemId; needs: Need[] }[] = [
  ...Object.entries({ ...balance.crafting.recipes, ...balance.kitchen.recipes, ...balance.magic.recipes }).map(([makes, cost]) => ({
    makes: makes as ItemId,
    needs: anyOf(makes as ItemId, needsOf(cost)),
  })),
  ...SMELTS.map((s) => ({ makes: s.ingot as ItemId, needs: needsOf(smeltNeeds(s.ore)) })),
  ...POTIONS.map((p) => ({ makes: p as ItemId, needs: anyOf(p, needsOf(potionNeeds(p)!)) })),
  ...DAIRY.map((d) => ({ makes: d as ItemId, needs: needsOf(dairyNeeds(d)) })),
];

/** INV-14: everything this goes into, in the recipes' order, with all each one takes. */
export const usedIn = (id: BagItemId) => RECIPES.filter((r) => r.needs.some((need) => need.ids.includes(id)));

/** INV-7: each number that differs between the tool in use and another of its kind. */
export function compare(now: Tool, other: Tool): { what: string; from: string; to: string; better: boolean }[] {
  const plain = (n: number) => (n === Infinity ? "no end" : n.toLocaleString("en-US"));
  const lasts = (t: Tool) => (t.lasting ? Infinity : t.durability); // SKILL-20
  const percent = (n: number) => `+${n}%`;
  const rows: [string, number, number, (n: number) => string, boolean?][] = [
    ["Energy", now.energyPerGo, other.energyPerGo, plain, true],
    ["Chance", now.bonus, other.bonus, percent],
    ["To hit", now.attackBonus, other.attackBonus, percent],
    ["Damage", now.damageBonus, other.damageBonus, (n) => `+${n}`],
    ["Blocks", now.armor, other.armor, plain],
    ["Uses when new", lasts(now), lasts(other), plain],
  ];
  return rows.filter(([, a, b]) => a !== b).map(([what, a, b, say, lower]) => ({ what, from: say(a), to: say(b), better: lower ? b < a : b > a }));
}
