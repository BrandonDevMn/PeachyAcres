import { balance } from "./balance";
import type { ItemId } from "./items";
import { type Tool, type ToolKind, runeNumbers, toolInfo, wearOf } from "./tools";
import type { EnemyId } from "./types";

// Runes and spell scrolls, docs/design/magic.md. The numbers are balance.magic.

export const RUNES = Object.keys(balance.magic.runes) as RuneId[];
export type RuneId = keyof typeof balance.magic.runes;
/** MAGIC-11: how many tiers each kind has: the last thing in a rune's id. */
export const RUNE_TIERS = [1, 2, 3] as const;
export const runeTier = (rune: RuneId): number => Number(rune.split("-")[1]);

/** This, if it's a rune, or null. */
export const runeOf = (id: unknown): RuneId | null => RUNES.find((r) => r === id) ?? null;

/** MAGIC-9: the four elements, in the order of their seasons. */
export type Element = keyof typeof balance.magic.elements;
export const ELEMENTS = Object.keys(balance.magic.elements) as Element[];

export type RuneKind = "efficiency" | "luck" | "unbreaking" | "wisdom" | Element;
/** "luck-2" is Luck. */
export const runeKind = (rune: RuneId): RuneKind => rune.split("-")[0] as RuneKind;

/** MAGIC-3: the tools a kind of rune does something for. */
const goesOn = (rune: RuneId, on: ToolKind): boolean => {
  const kind = runeKind(rune);
  if (kind === "unbreaking" || kind === "wisdom") return true;
  if (runeNumbers(rune).element) return on === "sword" || on === "armor";
  return on !== "armor"; // Efficiency and Luck: armor takes no energy and has no chance
};
/** MAGIC-3: whether a rune goes on this item, any tier but Trusty. */
export const runeFits = (rune: RuneId, itemId: unknown): boolean => {
  const tool = typeof itemId === "string" ? toolInfo(itemId) : null;
  return !!tool && !tool.lasting && goesOn(rune, tool.kind); // a rune on a Trusty tool would last for good
};

/** MAGIC-4, MAGIC-10: a tool with the enchantment on it, if any: every number the rune changes. Less energy is rounded down, but never free. */
export function enchanted(itemId: string, rune?: RuneId | null): Tool | null {
  const tool = toolInfo(itemId);
  if (!tool || !rune || tool.lasting) return tool;
  const { energyOff, luck, xpTimes, element, damage, block } = runeNumbers(rune);
  const wear = wearOf(rune);
  const sword = tool.kind === "sword";
  return {
    ...tool,
    energyPerGo: tool.energyPerGo && Math.max(balance.magic.leastEnergy, Math.floor((tool.energyPerGo * (100 - energyOff)) / 100)),
    bonus: sword || tool.kind === "armor" ? tool.bonus : tool.bonus + luck,
    attackBonus: sword ? tool.attackBonus + luck : tool.attackBonus,
    damageBonus: sword ? tool.damageBonus + damage : tool.damageBonus,
    wear,
    durability: Math.ceil(tool.durability / wear),
    xpTimes,
    element,
    elementBlock: tool.kind === "armor" ? block : 0,
  };
}

/** A spell on a scroll, as a weapon (COMBAT-19). */
export interface Spell {
  itemId: ItemId;
  /** "Firebolt". */
  name: string;
  type: Element;
  energy: number;
  damageDie: number;
  attackBonus: number;
  damageBonus: number;
}

/** COMBAT-19: a Firebolt is a Trusty Sword's attack, in every number, but fire. */
const SPELLS: readonly Spell[] = [
  { itemId: "firebolt-scroll", name: "Firebolt", type: "fire", energy: balance.skills.toolEnergy.wooden, damageDie: balance.combat.swordDie, attackBonus: balance.combat.attackBonus.wooden, damageBonus: balance.combat.damageBonus.wooden },
];

/** What a scroll casts, or null for anything else. */
export const spellInfo = (id: unknown): Spell | null => SPELLS.find((s) => s.itemId === id) ?? null;

/** COMBAT-20: whether an element does more to this enemy. */
export const isWeakTo = (enemy: EnemyId, type: Element, weak: Partial<Record<string, readonly string[]>> = balance.combat.weakTo): boolean => weak[enemy]?.includes(type) ?? false;
