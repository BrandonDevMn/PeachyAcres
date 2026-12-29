import type { OwnedTool } from "@shared/tools";
import type { ReactNode } from "react";
import { itemIcon } from "../icons";
import { nameOf } from "../enchanted";
import { runeOn } from "../itemInfo";
import { ownInfo } from "../myTools";
import ItemPicture from "./ItemPicture";

// Tools one by one, each with its uses left: in an item's card, the guild chest, and the pop-up that picks the one in
// use (docs/ux/inventory.md INV-6, docs/ux/action-screens.md ACT-5).

/** "142 of 200 uses left". */
export const usesText = (t: OwnedTool): string => ownInfo(t).lasting ? "Never wears out" : `${t.usesLeft.toLocaleString("en-US")} of ${ownInfo(t).durability.toLocaleString("en-US")} uses left`;

export function UsesBar({ tool }: { tool: OwnedTool }) {
  const { durability: max, lasting } = ownInfo(tool);
  if (lasting) return null; // SKILL-20
  return (
    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-peach-100" aria-hidden="true">
      <span className={`block h-full rounded-full ${tool.usesLeft * 5 <= max ? "bg-peach-600" : "bg-orchard"}`} style={{ width: `${(tool.usesLeft / max) * 100}%` }} />
    </span>
  );
}

/** MAGICUI-4: what a tool's enchantment does, under its uses left. Its name says which it has. */
export function RuneTag({ tool }: { tool: OwnedTool }) {
  if (!tool.rune) return null;
  return (
    <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-bark/80">
      <img src={itemIcon(tool.rune)} alt="" width={20} height={20} className="h-5 w-5" />
      {runeOn(tool.rune, tool.itemId)}
    </span>
  );
}

export default function ToolRows({ label, tools, named = false, busy = false, onPick, actions }: {
  label: string;
  tools: readonly OwnedTool[];
  /** With the picture and name, when they aren't all the same tool. */
  named?: boolean;
  busy?: boolean;
  /** The whole row is a button. */
  onPick?: (tool: OwnedTool) => void;
  /** Buttons under a row. */
  actions?: (tool: OwnedTool) => ReactNode;
}) {
  return (
    <ul aria-label={label} className="flex w-full flex-col gap-2 text-left">
      {tools.map((t) => {
        const times = t.count > 1 ? ` ×${t.count}` : "";
        const inside = (
          <>
            {named && <ItemPicture id={t.itemId} size={48} glows={t.rune} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100 p-1" />}
            <span className="min-w-0 flex-1">
              {named && <span className="block font-semibold">{nameOf(t)}{times}</span>}
              <span className={`block text-sm ${named ? "text-bark/65" : "font-semibold"}`}>{usesText(t)}{named ? "" : times}</span>
              <UsesBar tool={t} />
              <RuneTag tool={t} />
            </span>
            {t.inUse && <span className="shrink-0 text-sm font-semibold text-orchard">In use</span>}
          </>
        );
        const look = `flex min-h-14 w-full items-center gap-3 rounded-2xl bg-card p-3 text-left shadow-sm ${t.inUse ? "ring-2 ring-peach-600" : "ring-1 ring-bark/10"}`;
        return (
          <li key={`${t.itemId}-${t.id}-${t.inUse}`} className="shrink-0">
            {onPick ? (
              <button type="button" disabled={busy} aria-pressed={t.inUse} onClick={() => onPick(t)} className={`${look} active:bg-peach-100`}>
                {inside}
              </button>
            ) : (
              <div className={look}>{inside}</div>
            )}
            {actions && <div className="mt-1 flex gap-2 empty:hidden">{actions(t)}</div>}
          </li>
        );
      })}
    </ul>
  );
}
