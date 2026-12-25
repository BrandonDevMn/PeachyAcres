import type { InventoryItem } from "@shared/items";
import { enchanted } from "@shared/magic";
import { type OwnedTool, type Tool, type ToolKind, ofKind, ownedTools, toolsOf } from "@shared/tools";
import { useSyncExternalStore } from "react";

// The player's tools as the server last sent them, docs/design/skills.md (SKILL-11 to SKILL-13). Every
// answer that can change them carries them (api.ts), so every page shows the same uses left.

let current: OwnedTool[] | null = null;
const listeners = new Set<() => void>();

export function setMyTools(tools: OwnedTool[] | null): void {
  current = tools;
  for (const tell of listeners) tell();
}
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

/** The tools as the server last sent them, outside a component; null before it has. */
export const myTools = (): OwnedTool[] | null => current;

/** The tools now; until the server has sent them, what the Bag's stacks say. Null when neither is known. */
export function useMyTools(items: readonly InventoryItem[] | null | undefined): OwnedTool[] | null {
  const tools = useSyncExternalStore(subscribe, () => current);
  return tools ?? (items ? ownedTools(items) : null);
}

/** The tool of a kind in use, or null. */
export const inUse = (kind: ToolKind, tools: readonly OwnedTool[] | null): OwnedTool | null => ofKind(kind, tools ?? []).find((t) => t.inUse) ?? null;
/** Whether they own any of a kind; null while unknown. */
export const ownsAny = (kind: ToolKind, tools: readonly OwnedTool[] | null): boolean | null => (tools ? ofKind(kind, tools).length > 0 : null);
/** What a tool of theirs is, with its enchantment (MAGIC-4). */
export const ownInfo = (tool: OwnedTool): Tool => enchanted(tool.itemId, tool.rune)!;
/** SKILL-16: energy for one use of the tool in use; the Wooden one's with none. */
export const energyFor = (kind: ToolKind, tools: readonly OwnedTool[] | null): number => {
  const tool = inUse(kind, tools);
  return (tool ? ownInfo(tool) : toolsOf(kind)[0]!).energyPerGo;
};
