import { balance } from "./balance";
import type { ItemId } from "./items";
import type { Element, RuneId } from "./magic";

// Every tool's tiers, docs/design/skills.md (SKILL-10) and gathering.md (GATHER-8). The Trusty
// tools keep the ids they had before there were tiers, and their tier is still called "wooden" (BE-7). The player picks which one is in use (SKILL-13).

export const GATHER_TOOLS = ["fishing-pole", "pickaxe", "axe"] as const;
export type GatherTool = (typeof GATHER_TOOLS)[number];
export const TOOL_KINDS = [...GATHER_TOOLS, "watering-can", "sword", "milk-pail", "armor"] as const;
export type ToolKind = (typeof TOOL_KINDS)[number];
export const TOOL_TIERS = ["wooden", "stone", "copper", "iron", "gold", "diamond", "darksteel", "mythreal", "adamantine", "necronium"] as const;
export type ToolTier = (typeof TOOL_TIERS)[number];
/** "Trusty", "Darksteel". */
export const tierWord = (tier: ToolTier): string => tier === "wooden" ? "Trusty" : tier.charAt(0).toUpperCase() + tier.slice(1);

export interface Tool {
  itemId: ItemId;
  kind: ToolKind;
  tier: ToolTier;
  /** TOWN-7: what a shop asks; null for a tier no shop has. */
  price: number | null;
  /** SKILL-10: points added to the chance of the skill this tool serves; 0 for a Sword and armor, which have none. */
  bonus: number;
  /** SKILL-16, FARM-11: energy for one use: a go, a crop watered, an Attack, an animal or a dog; 0 for armor. */
  energyPerGo: number;
  /** SKILL-11: uses in a new one. */
  durability: number;
  /** SKILL-20: a Trusty one never wears out. `durability` is then only what older pages show. */
  lasting: boolean;
  /** SKILL-18: how much one use takes from it: 1, less with Unbreaking, or nothing for a Trusty one. */
  wear: number;
  /** Sword: points added to the chance to hit, and what's added to its damage die (COMBAT-13, COMBAT-14). */
  attackBonus: number;
  damageBonus: number;
  /** Armor: what it takes off every hit (COMBAT-16). */
  armor: number;
  /** MAGIC-4: times the XP of a use, more than 1 with Wisdom. */
  xpTimes: number;
  /** MAGIC-4, with Fortune: points on each find's own chance, and how many times as likely the rare fish are. */
  fortune: number;
  rareTimes: number;
  /** MAGIC-10: its element, if any: what a Sword's damage is, or what armor blocks `elementBlock` more of. */
  element: Element | null;
  elementBlock: number;
}

/** SKILL-10: with these a better tier adds less, so levels and Luck still count: no stage takes their chance back down. */
const GENTLER: readonly ToolKind[] = ["fishing-pole", "watering-can", "milk-pail"];
/** SKILL-10: points each tier above Trusty adds. */
export const bonusPerTier = (kind: ToolKind): number => (GENTLER.includes(kind) ? balance.skills.gentlerBonusPerTier : balance.skills.toolBonusPerTier);

const toolOf = (kind: ToolKind, tier: ToolTier): Tool => ({
  itemId: (tier === "wooden" ? kind : `${tier}-${kind}`) as ItemId, // armor has no Trusty tier (TOOLS)
  kind,
  tier,
  price: ((kind === "armor" ? balance.shops.armorPrice : kind === "sword" || kind === "milk-pail" ? balance.shops.smallToolPrices : balance.shops.toolPrices) as Partial<Record<ToolTier, number>>)[tier] ?? null,
  bonus: kind === "sword" || kind === "armor" ? 0 : balance.skills.toolBonus + TOOL_TIERS.indexOf(tier) * bonusPerTier(kind),
  energyPerGo: kind === "armor" ? 0 : (kind === "watering-can" ? balance.skills.waterEnergy : balance.skills.toolEnergy)[tier],
  durability: balance.skills.toolDurability[tier] * (kind === "watering-can" ? balance.skills.wateringCanLasts : 1),
  lasting: tier === "wooden",
  wear: tier === "wooden" ? 0 : 1,
  attackBonus: kind === "sword" ? balance.combat.attackBonus[tier] : 0,
  damageBonus: kind === "sword" ? balance.combat.damageBonus[tier] : 0,
  armor: kind === "armor" && tier !== "wooden" ? balance.combat.armor[tier] : 0,
  xpTimes: 1,
  fortune: 0,
  rareTimes: 1,
  element: null,
  elementBlock: 0,
});

const TOOLS: readonly Tool[] = TOOL_KINDS.flatMap((kind) => TOOL_TIERS.filter((tier) => kind !== "armor" || tier !== "wooden").map((tier) => toolOf(kind, tier)));

/** Every tier of one tool, Trusty to Necronium; armor starts at Stone. */
export const toolsOf = (kind: ToolKind): Tool[] => TOOLS.filter((t) => t.kind === kind);

/** What an item is as a tool, or null for anything else. */
export const toolInfo = (itemId: string): Tool | null => TOOLS.find((t) => t.itemId === itemId) ?? null;

/** The best tool of a kind among these item ids, or null with none: in use until a first pick is saved (SKILL-13). */
export const bestTool = (kind: ToolKind, owned: readonly string[]): Tool | null =>
  toolsOf(kind).filter((t) => owned.includes(t.itemId)).at(-1) ?? null;

/** SKILL-13: the kinds as a sentence names them ("Pick a pickaxe to use."). */
export const TOOL_WORD: Record<ToolKind, string> = {
  "fishing-pole": "a fishing pole",
  pickaxe: "a pickaxe",
  axe: "an axe",
  "watering-can": "a watering can",
  sword: "a sword",
  "milk-pail": "a milk pail",
  armor: "armor",
};
export const pickOne = (kind: ToolKind): string => `Pick ${TOOL_WORD[kind]} to use.`;

/** MAGIC-4: everything a rune changes, with what it leaves alone filled in. */
export interface RuneNumbers {
  energyOff: number;
  luck: number;
  wearOff: number;
  xpTimes: number;
  fortune: number;
  rareTimes: number;
  element: Element | null;
  damage: number;
  block: number;
}
export const runeNumbers = (rune: RuneId): RuneNumbers => ({
  energyOff: 0, luck: 0, wearOff: 0, xpTimes: 1, fortune: 0, rareTimes: 1, element: null, damage: 0, block: 0,
  ...(balance.magic.runes[rune] as Partial<RuneNumbers>),
});

/** SKILL-18: what one use takes. A quarter, a half and three quarters are exact in SQLite and here, so nothing is lost by rounding. */
export const wearOf = (rune?: RuneId | null): number => (rune ? (100 - runeNumbers(rune).wearOff) / 100 : 1);

/** A worn tool as it is stored: its own id and uses left, in a plain tool's uses (SKILL-18). New ones have no row of their own. */
export interface WornTool {
  id: string;
  itemId: string;
  usesLeft: number;
  /** MAGIC-3: its enchantment. */
  rune?: RuneId | null;
}

/** A tool the player owns, its uses left counted with its enchantment (SKILL-18), or `count` new ones of the same tier (then id is null). */
export interface OwnedTool {
  itemId: ItemId;
  id: string | null;
  usesLeft: number;
  count: number;
  inUse: boolean;
  /** MAGIC-3: its enchantment; left out without one. */
  rune?: RuneId;
}

/** Which tool of a kind is picked: a worn one by id, a new one by item, or none (itemId null) after a break. */
export interface ToolPick {
  kind: string;
  itemId: string | null;
  toolId: string | null;
}

/** Every tool among these stacks, best tier first, the most used first within a tier and the new ones last. */
export function ownedTools(items: readonly { itemId: string; quantity: number }[], worn: readonly WornTool[] = [], picks: readonly ToolPick[] = []): OwnedTool[] {
  return TOOL_KINDS.flatMap((kind) => {
    const all: OwnedTool[] = toolsOf(kind)
      .reverse()
      .flatMap((tool) => {
        const quantity = items.find((i) => i.itemId === tool.itemId)?.quantity ?? 0;
        const own = worn
          .filter((w) => w.itemId === tool.itemId)
          .sort((a, b) => a.usesLeft - b.usesLeft)
          .slice(0, quantity)
          .map((w) => ({ itemId: tool.itemId, id: w.id as string | null, usesLeft: tool.lasting ? tool.durability : Math.ceil(w.usesLeft / wearOf(w.rune)), count: 1, inUse: false, ...(w.rune ? { rune: w.rune } : {}) }));
        const fresh = quantity - own.length;
        return fresh > 0 ? [...own, { itemId: tool.itemId, id: null, usesLeft: tool.durability, count: fresh, inUse: false }] : own;
      });
    const pick = picks.find((p) => p.kind === kind);
    // No pick ever saved: the best one, and of its tier the one already started.
    const at = pick ? all.findIndex((t) => t.itemId === pick.itemId && t.id === pick.toolId) : all.length ? 0 : -1;
    const used = all[at];
    if (!used) return all;
    const rest = used.count > 1 ? [{ ...used, count: used.count - 1 }] : [];
    return [...all.slice(0, at), { ...used, count: 1, inUse: true }, ...rest, ...all.slice(at + 1)];
  });
}

/** The tools of one kind. */
export const ofKind = (kind: ToolKind, tools: readonly OwnedTool[]): OwnedTool[] => tools.filter((t) => toolInfo(t.itemId)?.kind === kind);
