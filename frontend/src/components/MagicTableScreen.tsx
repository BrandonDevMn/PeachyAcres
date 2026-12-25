import { balance } from "@shared/balance";
import { type InventoryItem, type ItemId, itemName } from "@shared/items";
import { RUNES, type RuneId, runeFits, runeKind } from "@shared/magic";
import { type OwnedTool, runeNumbers } from "@shared/tools";
import type { PlayerStats } from "@shared/types";
import { useState } from "react";
import { enchantTool, getInventory } from "../api";
import { withEnergy } from "../energy";
import { itemIcon } from "../icons";
import { runeLine, runeName, runeOn } from "../itemInfo";
import { useMyTools } from "../myTools";
import Equation from "./Equation";
import Sheet, { sheetBody, sheetList } from "./Sheet";
import type { Toast } from "./Toasts";
import ToolRows from "./ToolRows";
import { type AtTable, ScrollsScreen } from "./WorkbenchScreen";

// The Magic Table page, docs/ux/magic.md (MAGICUI): spell scrolls, made as at the workbench, and enchanting under them. The server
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

/** The tools a rune can go on: the right kind, and with no enchantment yet (MAGIC-3). */
const canTake = (rune: RuneId, tools: readonly OwnedTool[] | null) => (tools ?? []).filter((t) => runeFits(rune, t.itemId) && !t.rune);
/** "an Efficiency 1 Rune", "a Luck 1 Rune". */
const withA = (name: string) => `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`;

/** What a rune needs when they own nothing it could go on. */
const goesOn = (rune: RuneId): string => (runeNumbers(rune).element ? "a Sword or Armor" : runeKind(rune) === "fortune" ? "a Pickaxe, Axe or Fishing pole" : "a tool");

function Enchanting({ at: { items, energy, fresh }, ...props }: Props & { at: AtTable }) {
  const tools = useMyTools(items);
  const [open, setOpen] = useState<RuneId | null>(null);
  const have = (id: string) => items.find((i) => i.itemId === id)?.quantity ?? 0;

  return (
    <section aria-labelledby="enchanting" className="flex flex-col gap-2">
      <h2 id="enchanting" className="font-rounded text-lg font-bold">
        Enchanting
      </h2>
      <ul aria-label="Enchanting" className="flex flex-col gap-2">
        {RUNES.map((rune) => {
          const could = canTake(rune, tools);
          const count = could.reduce((sum, t) => sum + t.count, 0);
          // MAGIC-6: shown with no rune too, saying it needs one.
          const why = !have(rune) ? withA(itemName(rune)) : !count ? `${goesOn(rune)} with no enchantment` : energy < ENERGY ? `${ENERGY} energy` : null;
          // One in use stands for them all in the equation; an axe, or a sword for an element, when there's nothing to put it on.
          const on: ItemId = (could.find((t) => t.inUse) ?? could[0])?.itemId ?? (runeNumbers(rune).element ? "sword" : "axe");
          return (
            <li key={rune}>
              <button type="button" disabled={!fresh || !have(rune) || !count} onClick={withEnergy(energy, ENERGY, () => setOpen(rune))} className={`flex w-full flex-col gap-1 rounded-lg border-4 bg-card px-2 py-2 text-left shadow-sm ${why ? "border-peach-100" : "border-orchard"}`}>
                <span className="font-rounded font-bold leading-tight">{runeName(rune)}</span>
                <Equation needs={[[rune, 1], [on, 1]]} energy={ENERGY} makes={on} have={(id) => (id === rune ? have(rune) : count)} energyNow={energy} />
                <span className="text-sm leading-tight text-bark/80">{runeLine(rune)}</span>
                <span className={`text-sm leading-tight ${why ? "text-bark/80" : "font-semibold text-orchard"}`}>{why ? `Needs ${why}` : "Ready to enchant"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <EnchantSheet {...props} rune={open} tools={canTake(open, tools)} energy={energy} onClosed={() => setOpen(null)} />}
    </section>
  );
}

function EnchantSheet({ rune, tools, energy, onStats, onItems, onOffline, onToast, onClosed }: Omit<Props, "items" | "energy"> & { rune: RuneId; tools: readonly OwnedTool[]; energy: number; onClosed: () => void }) {
  const [picked, setPicked] = useState<OwnedTool | null>(tools.length === 1 ? tools[0]! : null);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  // A new one in use and the other new ones are the same to the server, so one row stands for them.
  const rows = tools.filter((t, i) => tools.findIndex((o) => o.itemId === t.itemId && o.id === t.id) === i);

  const enchant = async (tool: OwnedTool, close: () => void) => {
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await enchantTool({ rune, itemId: tool.itemId, toolId: tool.id });
      if (answer.kind === "done") {
        onStats(answer.answer.stats);
        onItems(answer.answer.items);
        onToast?.({ icon: itemIcon(rune), text: `Your ${itemName(tool.itemId)} has ${runeName(rune)}!` });
        close();
      } else {
        setRefusal(answer.message);
        onItems(await getInventory()); // something changed elsewhere: show what's really there
        setBusy(false);
      }
    } catch {
      onOffline();
    }
  };

  return (
    <Sheet labelledBy="enchant-title" onClosed={onClosed}>
      {(close) => (
        <div className={sheetBody}>
          <h2 id="enchant-title" className="font-rounded text-xl font-bold">
            {picked ? `Put ${runeName(rune)} on your ${itemName(picked.itemId)}?` : `Put ${runeName(rune)} on which?`}
          </h2>
          <div className={sheetList}>
            <ToolRows named label="Which one" tools={picked ? [picked] : rows} busy={busy} onPick={picked ? undefined : setPicked} />
          </div>
          {picked && (
            <>
              <p className="shrink-0 text-sm text-bark/80">
                {runeOn(rune, picked.itemId)}. The rune stays on it: when it breaks, the rune is gone too.
              </p>
              <button type="button" disabled={busy} onClick={withEnergy(energy, ENERGY, () => enchant(picked, close))} className={`${primary} shrink-0`}>
                Enchant · {ENERGY} energy
              </button>
            </>
          )}
          {refusal && (
            <p role="status" className="shrink-0 text-sm font-semibold">
              {refusal}
            </p>
          )}
          <button type="button" onClick={close} className={`${secondary} shrink-0`}>
            Not now
          </button>
        </div>
      )}
    </Sheet>
  );
}
