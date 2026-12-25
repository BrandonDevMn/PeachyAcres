import { balance } from "@shared/balance";
import { type InventoryItem, itemName } from "@shared/items";
import type { OwnedTool } from "@shared/tools";
import { useState } from "react";
import HowMany from "./HowMany";
import ToolRows, { usesText } from "./ToolRows";

// GUILDUI-7: tools in or out of the guild chest. Those with the same uses left go together, as many as the player says.

/** One row for each number of uses left. "In use" only says something about a tool on its own. */
function sameUses(tools: readonly OwnedTool[]): OwnedTool[] {
  const rows = new Map<number, OwnedTool>();
  for (const t of tools) {
    const row = rows.get(t.usesLeft);
    rows.set(t.usesLeft, row ? { ...row, id: null, count: row.count + t.count, inUse: false } : t);
  }
  return [...rows.values()].sort((a, b) => a.usesLeft - b.usesLeft);
}

export default function ToolMove({ item, word, tools, busy, onMove }: {
  item: InventoryItem;
  word: "Put in" | "Take";
  tools: readonly OwnedTool[];
  busy: boolean;
  onMove: (n: number, usesLeft: number) => void;
}) {
  const rows = sameUses(tools);
  const [picked, setPicked] = useState<number | null>(null);
  const row = rows.length === 1 ? rows[0]! : rows.find((t) => t.usesLeft === picked);
  if (!row) {
    return (
      <>
        <p className="font-semibold">{word} which?</p>
        <ToolRows label="Which one" tools={rows} busy={busy} onPick={(t) => (t.count === 1 ? onMove(1, t.usesLeft) : setPicked(t.usesLeft))} />
      </>
    );
  }
  return (
    <>
      {row.count > 1 && <p className="font-semibold">{usesText(row)} ×{row.count}</p>}
      <HowMany key={`${row.usesLeft}-${row.count}`} max={Math.min(row.count, balance.guilds.maxMove)} name={itemName(item.itemId)}>
        {(n) => (
          <button type="button" disabled={busy || n === null} onClick={() => onMove(n!, row.usesLeft)} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600">
            {row.count === 1 ? `${word} · ${usesText(row)}` : n === null ? word : `${word} ${n.toLocaleString("en-US")}`}
          </button>
        )}
      </HowMany>
      {rows.length > 1 && (
        <button type="button" disabled={busy} onClick={() => setPicked(null)} className="min-h-11 w-full rounded-xl px-6 font-semibold text-peach-600">
          Different ones
        </button>
      )}
    </>
  );
}
