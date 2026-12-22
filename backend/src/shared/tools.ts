import { balance } from "./balance";
import type { ItemId } from "./items";

// Every tool's tiers, docs/design/skills.md (SKILL-10) and gathering.md (GATHER-8). The Wooden
// tools keep the ids they had before there were tiers. The server decides which one an action
// uses; the page only shows it.

export const GATHER_TOOLS = ["fishing-pole", "pickaxe", "axe"] as const;
export type GatherTool = (typeof GATHER_TOOLS)[number];
export const TOOL_KINDS = [...GATHER_TOOLS, "watering-can", "sword", "milk-pail"] as const;
export type ToolKind = (typeof TOOL_KINDS)[number];
export const TOOL_TIERS = ["wooden", "stone", "iron", "gold", "diamond"] as const;
export type ToolTier = (typeof TOOL_TIERS)[number];

export interface Tool {
  itemId: ItemId;
  kind: ToolKind;
  tier: ToolTier;
  price: number;
  /** SKILL-10: points added to the chance of the skill this tool serves. */
  bonus: number;
  /** Energy for one go (gathering tools) or one crop (Watering can); 0 for the others. */
  energyPerGo: number;
  /** Gathering tools: how many of the common find, 1 to this. */
  findDie: number;
  /** Sword: added to the attack die. */
  attackBonus: number;
}

const isGather = (kind: ToolKind): kind is GatherTool => (GATHER_TOOLS as readonly string[]).includes(kind);

const toolOf = (kind: ToolKind, tier: ToolTier): Tool => ({
  itemId: tier === "wooden" ? kind : `${tier}-${kind}`,
  kind,
  tier,
  price: (kind === "sword" || kind === "milk-pail" ? balance.shops.smallToolPrices : balance.shops.toolPrices)[tier],
  bonus: TOOL_TIERS.indexOf(tier) * balance.skills.toolBonusPerTier,
  energyPerGo: isGather(kind) ? balance.gathering.tools[tier].energyPerGo : kind === "watering-can" ? balance.farming.waterEnergy[tier] : 0,
  findDie: isGather(kind) ? balance.gathering.tools[tier].findDie : 1,
  attackBonus: kind === "sword" ? balance.combat.attackBonus[tier] : 0,
});

const TOOLS: readonly Tool[] = TOOL_KINDS.flatMap((kind) => TOOL_TIERS.map((tier) => toolOf(kind, tier)));

/** Every tier of one tool, Wooden to Diamond. */
export const toolsOf = (kind: ToolKind): Tool[] => TOOLS.filter((t) => t.kind === kind);

/** What an item is as a tool, or null for anything else. */
export const toolInfo = (itemId: string): Tool | null => TOOLS.find((t) => t.itemId === itemId) ?? null;

/** The best tool of a kind among these item ids, or null with none. */
export const bestTool = (kind: ToolKind, owned: readonly string[]): Tool | null =>
  toolsOf(kind).filter((t) => owned.includes(t.itemId)).at(-1) ?? null;
