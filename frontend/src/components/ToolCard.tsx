import type { InventoryItem } from "@shared/items";
import { type OwnedTool, type ToolKind, ofKind, toolInfo, toolsOf } from "@shared/tools";
import { useState } from "react";
import { pickTool } from "../api";
import { nameOf } from "../enchanted";
import { inUse, useMyTools } from "../myTools";
import Sheet from "./Sheet";
import ItemPicture from "./ItemPicture";
import ToolRows, { RuneTag, UsesBar, usesText } from "./ToolRows";

// "Currently using" and "Your tools", docs/ux/action-screens.md (ACT-5, ACT-10): the tool in use with its
// durability, and every one of its kind to pick from. On every page that uses a tool.

/** COMBAT-16: what the popup says with none. */
export const NO_ARMOR = "You have no armor. Make some at your workbench, or buy Iron Armor from Marnie Trinkett.";

const kindName = (kind: ToolKind) => kind.replace("-", " ");

export default function ToolCard({
  kind,
  items,
  noTool,
  open: openNow,
  onOpen,
  onOffline,
}: {
  kind: ToolKind;
  items: InventoryItem[] | null;
  /** What the popup says with none. */
  noTool: string;
  /** The page can open the popup itself (ACT-6). */
  open?: boolean;
  onOpen?: (open: boolean) => void;
  onOffline: () => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openNow ?? ownOpen;
  const setOpen = onOpen ?? setOwnOpen;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const tools = useMyTools(items);
  const mine = ofKind(kind, tools ?? []);
  const used = inUse(kind, tools);

  const pick = async (tool: OwnedTool, close: () => void) => {
    if (busy) return;
    if (tool.inUse) return close();
    setBusy(true);
    setMessage(null);
    try {
      const answer = await pickTool(tool.itemId, tool.id);
      if (answer.kind === "refused") setMessage(answer.message);
      else close();
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <section aria-labelledby={`using-${kind}`}>
      <h2 id={`using-${kind}`} className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-bark/60">{kind === "armor" ? "Wearing" : "Currently using"}</h2>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-card p-3 text-left shadow-sm ring-1 ring-bark/10 active:bg-peach-100"
      >
        <ItemPicture id={used?.itemId ?? toolsOf(kind)[0]!.itemId} size={48} glows={used?.rune} className={`h-12 w-12 rounded-xl bg-peach-100 p-1 ${used ? "" : "opacity-40"}`} />
        <span className="min-w-0 flex-1">
          <span className="block font-rounded text-lg font-bold">{used ? nameOf(used) : tools === null ? "…" : mine.length > 0 ? (kind === "armor" ? "No armor on" : `No ${kindName(kind)} in use`) : `No ${kindName(kind)}`}</span>
          <span className="block text-sm text-bark/65">{used ? `${kind === "armor" ? `Blocks ${toolInfo(used.itemId)!.armor} · ` : ""}${usesText(used)}` : mine.length > 0 ? "Tap to pick one" : (kind === "armor" ? "Tap to see how to get some" : "Tap to see your tools")}</span>
          {used && <UsesBar tool={used} />}
          {used && <RuneTag tool={used} />}
        </span>
        <span aria-hidden="true" className="text-2xl text-peach-600">›</span>
      </button>

      {open && (
        <Sheet labelledBy="tool-picker-title" onClosed={() => { setOpen(false); setMessage(null); }}>
          {(close) => (
            <div className="flex flex-col gap-3 text-left">
              <div className="flex items-center justify-between">
                <h2 id="tool-picker-title" className="font-rounded text-xl font-bold">{kind === "armor" ? "Your armor" : "Your tools"}</h2>
                <button type="button" aria-label="Close tool picker" onClick={close} className="min-h-11 min-w-11 rounded-full text-2xl text-peach-600 active:bg-peach-100">×</button>
              </div>
              {message && <p role="status" className="text-sm font-semibold text-peach-600">{message}</p>}
              {mine.length > 0 ? (
                <div className="max-h-[calc(55*var(--vh,1vh))] overflow-y-auto p-1">
                  <ToolRows named label={kind === "armor" ? "Your armor" : "Your tools"} tools={mine} busy={busy} onPick={(t) => void pick(t, close)} />
                </div>
              ) : (
                <p>{noTool}</p>
              )}
            </div>
          )}
        </Sheet>
      )}
    </section>
  );
}
