import { type InventoryItem, itemName } from "@shared/items";
import { type RuneId, runeKind } from "@shared/magic";
import type { OwnedTool } from "@shared/tools";
import { runeName } from "./itemInfo";

// MAGICUI-5: an enchanted tool is shown as a thing of its own, with its own name, numbers and glow. The server still counts it with
// the plain ones (`inventory`), so the pages take them apart here, from the tools one by one.

/** Something in a Bag or chest; `rune` for the enchanted ones of a tool. */
export type Thing = InventoryItem & { rune?: RuneId | null };

/** "Iron Axe, Efficiency 1"; a plain one is just "Iron Axe". */
export const nameOf = ({ itemId, rune }: { itemId: string; rune?: RuneId | null }): string => (rune ? `${itemName(itemId as InventoryItem["itemId"])}, ${runeName(rune)}` : itemName(itemId as InventoryItem["itemId"]));

/** MAGICUI-5: the class that makes a tool's picture glow in its rune's color (index.css). */
export const glowOf = (rune?: RuneId | null): string => (rune ? `enchanted glow-${runeKind(rune)}` : "");

/** One for each thing shown. */
export const thingKey = (t: Thing): string => `${t.itemId}${t.rune ? `+${t.rune}` : ""}`;

/** Whether this very tool is one of those. */
export const isOneOf = (tool: OwnedTool, thing: Thing): boolean => tool.itemId === thing.itemId && (tool.rune ?? null) === (thing.rune ?? null);

/** The enchanted ones taken out of each stack, just before the plain ones. */
export function takenApart(items: readonly InventoryItem[], tools?: readonly OwnedTool[] | null): Thing[] {
  return items.flatMap((item): Thing[] => {
    const runes = new Map<RuneId, number>();
    for (const t of tools ?? []) if (t.itemId === item.itemId && t.rune) runes.set(t.rune, (runes.get(t.rune) ?? 0) + t.count);
    if (runes.size === 0) return [item];
    const plain = item.quantity - [...runes.values()].reduce((sum, n) => sum + n, 0);
    return [...[...runes].map(([rune, quantity]) => ({ ...item, quantity, rune })), ...(plain > 0 ? [{ ...item, quantity: plain }] : [])];
  });
}
