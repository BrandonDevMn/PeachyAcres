import { balance } from "@shared/balance";
import { type InventoryItem, itemName } from "@shared/items";
import { RUNES, type RuneId, runeFits, runeOf } from "@shared/magic";
import type { OwnedTool } from "@shared/tools";
import type { PlayerStats } from "@shared/types";
import { useContext, useState } from "react";
import { enchantTool, getInventory } from "../api";
import { nameOf } from "../enchanted";
import { withEnergy } from "../energy";
import { itemIcon } from "../icons";
import { runeLine, runeName, runeOn } from "../itemInfo";
import { useMyTools } from "../myTools";
import Inventory from "./Inventory";
import ItemPicture from "./ItemPicture";
import { LibraryContext } from "./LibraryIcon";
import Sheet, { sheetBody, sheetList } from "./Sheet";
import type { Toast } from "./Toasts";
import ToolRows from "./ToolRows";
import { type AtTable, ScrollsScreen } from "./WorkbenchScreen";

// The Magic Table page, docs/ux/magic.md (MAGICUI): spell scrolls, made as at the workbench, enchanting under them, and runes to make last. The server
// decides what goes on what (docs/design/magic.md).

const ENERGY = balance.magic.energy;
const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-3 font-semibold text-peach-600 ring-2 ring-peach-600";

interface Props {
  items: InventoryItem[] | null;
  energy: number | undefined;
  onStats: (stats: PlayerStats) => void;
  onItems: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  onWalter: () => void;
}

export default function MagicTableScreen(props: Props) {
  return <ScrollsScreen {...props}>{(at) => <Enchanting {...props} at={at} />}</ScrollsScreen>;
}

/** One of the card's two squares, or what comes out: empty, it says what goes there. */
const square = "flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl p-1 text-sm font-semibold";
const slot = (filled: boolean) => `${square} min-h-11 min-w-11 active:opacity-70 disabled:opacity-60 ${filled ? "bg-peach-100 ring-2 ring-peach-600" : "border-2 border-dashed border-peach-600 bg-white text-peach-600"}`;

/** MAGICUI-2, MAGICUI-3: a rune, an item, and what they make. */
function Enchanting({ at: { items, energy, fresh }, onStats, onItems, onOffline, onToast }: Props & { at: AtTable }) {
  const tools = useMyTools(items);
  const openLibrary = useContext(LibraryContext);
  const [rune, setRune] = useState<RuneId | null>(null);
  const [tool, setTool] = useState<OwnedTool | null>(null);
  const [choosing, setChoosing] = useState<"rune" | "item" | null>(null);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  const runes = items.filter((i) => runeOf(i.itemId) && i.quantity > 0);
  // MAGIC-3: one enchantment each, so only what has none. A new one in use and the other new ones are the same to the server: one row.
  const free = (tools ?? []).filter((t) => !t.rune).filter((t, i, all) => all.findIndex((o) => o.itemId === t.itemId && o.id === t.id) === i);
  // Either can be picked first; the other then only shows what goes with it.
  const runesNow = tool ? runes.filter((r) => runeFits(r.itemId as RuneId, tool.itemId)) : runes;
  const toolsNow = rune ? free.filter((t) => runeFits(rune, t.itemId)) : free;
  // Something may have gone since it was picked (used up here, or on another device).
  const picked = rune && runes.some((r) => r.itemId === rune) ? rune : null;
  const on = tool && free.some((t) => t.itemId === tool.itemId && t.id === tool.id) ? tool : null;

  const enchant = async () => {
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await enchantTool({ rune: picked!, itemId: on!.itemId, toolId: on!.id });
      if (answer.kind === "done") {
        onStats(answer.answer.stats);
        onItems(answer.answer.items);
        onToast?.({ icon: itemIcon(picked!), text: `Your ${itemName(on!.itemId)} has ${runeName(picked!)}!` });
        setRune(null);
        setTool(null);
      } else {
        setRefusal(answer.message);
        onItems(await getInventory()); // something changed elsewhere: show what's really there
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const sign = (s: string) => (
    <span aria-hidden="true" className="text-xl font-bold text-bark/60">
      {s}
    </span>
  );
  return (
    <section aria-labelledby="enchanting" className="flex flex-col gap-2">
      <h2 id="enchanting" className="font-rounded text-lg font-bold">
        Enchanting
      </h2>
      <div className="flex flex-col items-center gap-3 rounded-lg border-4 border-peach-100 bg-card p-3 shadow-sm">
        <div className="flex items-center justify-center gap-2">
          <button type="button" disabled={!fresh || busy} aria-label={picked ? `Rune: ${runeName(picked)}. Pick another` : "Pick a rune"} onClick={() => setChoosing("rune")} className={slot(!!picked)}>
            {picked ? <img src={itemIcon(picked)} alt="" width={64} height={64} className="h-16 w-16" /> : "Rune"}
          </button>
          {sign("+")}
          <button type="button" disabled={!fresh || busy} aria-label={on ? `Item: ${itemName(on.itemId)}. Pick another` : "Pick an item"} onClick={() => setChoosing("item")} className={slot(!!on)}>
            {on ? <img src={itemIcon(on.itemId)} alt="" width={64} height={64} className="h-16 w-16" /> : "Item"}
          </button>
          {sign("=")}
          <div data-testid="result" className={`${square} bg-peach-100/60 text-bark/60`}>
            {picked && on ? <ItemPicture id={on.itemId} size={64} glows={picked} className="h-16 w-16" /> : <span className="text-2xl">?</span>}
          </div>
        </div>
        {picked && on ? (
          <div className="text-center">
            <p className="font-rounded font-bold">{nameOf({ itemId: on.itemId, rune: picked })}</p>
            <p>{runeOn(picked, on.itemId)}</p>
            <p className="text-sm text-bark/80">The rune stays on it: when it breaks, the rune is gone too.</p>
          </div>
        ) : (
          <p className="text-center text-sm text-bark/80">{picked ? `${runeLine(picked)}. Now pick an item.` : on ? "Now pick a rune." : "Pick a rune and an item to put it on."}</p>
        )}
        <button type="button" disabled={!fresh || busy || !picked || !on} onClick={withEnergy(energy, ENERGY, () => void enchant())} className={primary}>
          Enchant · {ENERGY} energy
        </button>
        {refusal && (
          <p role="status" className="text-center text-sm font-semibold">
            {refusal}
          </p>
        )}
      </div>

      {choosing === "rune" && (
        <Sheet labelledBy="rune-title" onClosed={() => setChoosing(null)}>
          {(close) => (
            <div className={sheetBody}>
              <h2 id="rune-title" className="font-rounded text-xl font-bold">
                Which rune?
              </h2>
              {runesNow.length > 0 ? (
                <Inventory
                  label="Your runes"
                  items={runesNow}
                  view="list"
                  onPick={(i) => {
                    setRune(i.itemId as RuneId);
                    setRefusal(null);
                    close();
                  }}
                  words={(i) => ({ line: runeLine(i.itemId as RuneId) })}
                />
              ) : (
                <p>{runes.length > 0 ? `None of your runes go on your ${itemName(tool!.itemId)}.` : "You have no runes. You can make them at the bottom of this page."}</p>
              )}
              <button type="button" onClick={() => openLibrary("how:magic")} className={`${secondary} shrink-0`}>
                See all {RUNES.length} in the library
              </button>
              <button type="button" onClick={close} className="min-h-11 w-full shrink-0 rounded-xl px-6 font-semibold text-bark/70">
                Close
              </button>
            </div>
          )}
        </Sheet>
      )}
      {choosing === "item" && (
        <Sheet labelledBy="enchant-item-title" onClosed={() => setChoosing(null)}>
          {(close) => (
            <div className={sheetBody}>
              <h2 id="enchant-item-title" className="font-rounded text-xl font-bold">
                {rune ? `Put ${runeName(rune)} on which?` : "Which item?"}
              </h2>
              {toolsNow.length > 0 ? (
                <div className={sheetList}>
                  <ToolRows
                    named
                    label="Which one"
                    tools={toolsNow}
                    onPick={(t) => {
                      setTool(t);
                      setRefusal(null);
                      close();
                    }}
                  />
                </div>
              ) : (
                <p>{rune ? `You have nothing ${runeName(rune)} can go on. An item holds one rune, for good.` : "You have no tools or armor without a rune."}</p>
              )}
              <button type="button" onClick={close} className="min-h-11 w-full shrink-0 rounded-xl px-6 font-semibold text-bark/70">
                Close
              </button>
            </div>
          )}
        </Sheet>
      )}
    </section>
  );
}
