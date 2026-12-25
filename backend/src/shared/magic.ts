import { balance } from "./balance";
import type { ItemId } from "./items";
import { type Tool, toolInfo, wearOf } from "./tools";
import type { EnemyId } from "./types";

// Runes and spell scrolls, docs/design/magic.md. The numbers are balance.magic.

export const RUNES = Object.keys(balance.magic.runes) as RuneId[];
export type RuneId = keyof typeof balance.magic.runes;

/** This, if it's a rune, or null. */
export const runeOf = (id: unknown): RuneId | null => RUNES.find((r) => r === id) ?? null;

export type RuneKind = "efficiency" | "luck" | "unbreaking";
/** "luck-2" is Luck. */
export const runeKind = (rune: RuneId): RuneKind => rune.split("-")[0] as RuneKind;

/** MAGIC-3: a rune goes on any tool it does something for: armor takes no energy and has no chance, so only Unbreaking. */
export const runeFits = (rune: RuneId, itemId: unknown): boolean => {
  const tool = typeof itemId === "string" ? toolInfo(itemId) : null;
  return !!tool && (tool.kind !== "armor" || runeKind(rune) === "unbreaking");
};

/** MAGIC-4: a tool with the enchantment on it, if any: less energy (rounded down, but never free), a better chance, or less wear. */
export function enchanted(itemId: string, rune?: RuneId | null): Tool | null {
  const tool = toolInfo(itemId);
  if (!tool || !rune) return tool;
  const { energyOff, luck } = balance.magic.runes[rune];
  const wear = wearOf(rune);
  return {
    ...tool,
    energyPerGo: tool.energyPerGo && Math.max(balance.magic.leastEnergy, Math.floor((tool.energyPerGo * (100 - energyOff)) / 100)),
    bonus: tool.kind === "sword" || tool.kind === "armor" ? tool.bonus : tool.bonus + luck,
    attackBonus: tool.kind === "sword" ? tool.attackBonus + luck : tool.attackBonus,
    wear,
    durability: Math.ceil(tool.durability / wear),
  };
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
