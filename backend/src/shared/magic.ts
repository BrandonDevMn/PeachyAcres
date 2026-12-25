import { balance } from "./balance";
import type { ItemId } from "./items";
import { type Tool, toolInfo } from "./tools";
import type { EnemyId } from "./types";

// Runes and spell scrolls, docs/design/magic.md. The numbers are balance.magic.

export const RUNES = Object.keys(balance.magic.runes) as RuneId[];
export type RuneId = keyof typeof balance.magic.runes;

/** This, if it's a rune, or null. */
export const runeOf = (id: unknown): RuneId | null => RUNES.find((r) => r === id) ?? null;

/** MAGIC-4: whether this rune goes on this tool. */
export const runeFits = (rune: RuneId, itemId: unknown): boolean => (balance.magic.runes[rune].tools as readonly unknown[]).includes(itemId);

/** A tool with the enchantment on it, if any: Efficiency takes its share off the energy, rounded down (MAGIC-4). */
export function enchanted(itemId: string, rune?: RuneId | null): Tool | null {
  const tool = toolInfo(itemId);
  return tool && rune ? { ...tool, energyPerGo: Math.floor((tool.energyPerGo * (100 - balance.magic.runes[rune].energyOff)) / 100) } : tool;
}

export type DamageType = "fire";

/** A spell on a scroll, as a weapon (COMBAT-19). */
export interface Spell {
  itemId: ItemId;
  /** "Firebolt". */
  name: string;
  type: DamageType;
  energy: number;
  damageDie: number;
  attackBonus: number;
  damageBonus: number;
}

/** COMBAT-19: a Firebolt is a Wooden Sword's attack, in every number, but fire. */
const SPELLS: readonly Spell[] = [
  { itemId: "firebolt-scroll", name: "Firebolt", type: "fire", energy: balance.skills.toolEnergy.wooden, damageDie: balance.combat.swordDie, attackBonus: balance.combat.attackBonus.wooden, damageBonus: balance.combat.damageBonus.wooden },
];

/** What a scroll casts, or null for anything else. */
export const spellInfo = (id: unknown): Spell | null => SPELLS.find((s) => s.itemId === id) ?? null;

/** COMBAT-20: whether a type of damage does more to this enemy. */
export const isWeakTo = (enemy: EnemyId, type: DamageType, weak: Partial<Record<string, readonly string[]>> = balance.combat.weakTo): boolean => weak[enemy]?.includes(type) ?? false;
