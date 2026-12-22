import { balance } from "./balance";
import type { ItemId } from "./items";

// The gathering tools' tiers, docs/design/gathering.md (GATHER-8). The Wooden tools keep the ids
// they had before there were tiers. The server decides which one a go uses; the page only shows it.

export const TOOL_KINDS = ["fishing-pole", "pickaxe", "axe"] as const;
export type ToolKind = (typeof TOOL_KINDS)[number];
export const TOOL_TIERS = ["wooden", "stone", "iron", "gold", "diamond"] as const;
export type ToolTier = (typeof TOOL_TIERS)[number];

export interface Tool {
  itemId: ItemId;
  kind: ToolKind;
  tier: ToolTier;
  energyPerGo: number;
  findDie: number;
  price: number;
}

const toolOf = (kind: ToolKind, tier: ToolTier): Tool => ({
  itemId: tier === "wooden" ? kind : `${tier}-${kind}`,
  kind,
  tier,
  ...balance.gathering.tools[tier],
  price: balance.shops.toolPrices[tier],
});

const TOOLS: readonly Tool[] = TOOL_KINDS.flatMap((kind) => TOOL_TIERS.map((tier) => toolOf(kind, tier)));

/** Every tier of one tool, Wooden to Diamond; none for something without tiers. */
export const toolsOf = (kind: string): Tool[] => TOOLS.filter((t) => t.kind === kind);

/** What an item is as a gathering tool, or null for anything else. */
export const toolInfo = (itemId: string): Tool | null => TOOLS.find((t) => t.itemId === itemId) ?? null;

/** The best tool of a kind among these item ids, or null with none. */
export const bestTool = (kind: ToolKind, owned: readonly string[]): Tool | null =>
  toolsOf(kind).filter((t) => owned.includes(t.itemId)).at(-1) ?? null;
