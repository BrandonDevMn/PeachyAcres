import { canThrowAway } from "@shared/discards";
import { foodInfo, isDrink, noUse } from "@shared/food";
import { type InventoryItem, type ItemId, itemName, nameFor } from "@shared/items";
import { type OwnedTool, toolInfo } from "@shared/tools";
import type { PlayerStats } from "@shared/types";
import { useEffect, useState } from "react";
import { eatItem, pickTool, takeInventory, throwAway } from "../api";
import { itemIcon } from "../icons";
import { buyerOf, categoryOf, gainText } from "../itemInfo";
import type { Page } from "../menus";
import { inUse, useMyTools } from "../myTools";
import ConfirmDialog from "./ConfirmDialog";
import HowMany from "./HowMany";
import Inventory from "./Inventory";
import ItemCard, { BUYER_NAME } from "./ItemCard";
import type { Toast } from "./Toasts";
import ToolRows, { usesText } from "./ToolRows";

// The Bag, docs/ux/bag-and-you.md (BAG-1 to BAG-9): the inventory (docs/ux/inventory.md) with what a player can do with their
// own things: eat, put a tool in use, go and sell, throw away. The server decides all of it.

const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-4 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-4 font-semibold text-peach-600 ring-2 ring-peach-600 disabled:opacity-50";
const danger = "min-h-11 min-w-11 w-full rounded-xl px-4 font-semibold text-red-700 ring-2 ring-red-700 disabled:opacity-50";

export default function BagScreen({
  initialItems = null,
  onOffline,
  onItems,
  onGo,
  stats,
  inBattle = false,
  onStats,
  onToast,
}: {
  /** The Bag as the game last read it, shown at once and then refreshed (bug 2026-12-19). */
  initialItems?: InventoryItem[] | null;
  onOffline: () => void;
  onItems?: (items: InventoryItem[]) => void;
  /** BAG-4: "Sell at Gill's" goes there. */
  onGo?: (page: Page) => void;
  /** BAG-8: for eating. */
  stats?: PlayerStats;
  inBattle?: boolean;
  onStats?: (stats: PlayerStats) => void;
  onToast?: (toast: Toast) => void;
}) {
  const [items, setItems] = useState<InventoryItem[] | null>(initialItems);
  const [busy, setBusy] = useState(false);
  /** The server's words, for the item they were about. */
  const [refusal, setRefusal] = useState<{ itemId: string; text: string } | null>(null);
  const [tossing, setTossing] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ item: InventoryItem; n: number; tool?: OwnedTool } | null>(null);
  const myTools = useMyTools(items);

  // docs/ux/design-system.md: the footer's Peachies follow the backpack.
  useEffect(() => {
    if (items) onItems?.(items);
  }, [items, onItems]);

  useEffect(() => {
    let cancelled = false;
    takeInventory()
      .then((list) => !cancelled && setItems(list))
      .catch(() => !cancelled && onOffline());
    return () => {
      cancelled = true;
    };
  }, [onOffline]);

  // Not ready yet: soft placeholder tiles, never a loading text (DS-16).
  if (!items) {
    return (
      <ul aria-label="Loading your items" aria-busy="true" className="grid grid-cols-5 gap-2">
        {Array.from({ length: 15 }, (_, i) => (
          <li key={i} className="aspect-square animate-pulse rounded-xl bg-peach-100" />
        ))}
      </ul>
    );
  }
  // BAG-2: Peachies show in the footer, not as a tile.
  const things = items.filter((i) => categoryOf(i.itemId) !== null);
  if (things.length === 0) return <p className="pt-5 text-center text-stone-600">Your backpack is empty.</p>;

  const run = async (itemId: string, action: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setRefusal(null);
    try {
      const refused = await action();
      if (refused) setRefusal({ itemId, text: refused });
      setBusy(false);
    } catch {
      onOffline();
    }
  };
  const eat = (item: InventoryItem) =>
    run(item.itemId, async () => {
      const answer = await eatItem(item.itemId);
      if (answer.kind !== "done") return answer.message;
      onStats?.(answer.answer.stats);
      setItems(answer.answer.items);
      onToast?.({ icon: itemIcon(item.itemId), text: gainText(answer.answer) });
      return null;
    });
  const use = (tool: OwnedTool) =>
    run(tool.itemId, async () => {
      const answer = await pickTool(tool.itemId, tool.id);
      if (answer.kind === "refused") return answer.message;
      onToast?.({ icon: itemIcon(tool.itemId), text: `Using your ${itemName(tool.itemId)}` });
      return null;
    });
  const toss = ({ item, n, tool }: NonNullable<typeof asking>) =>
    run(item.itemId, async () => {
      const answer = await throwAway(item.itemId, n, tool ? tool.id : undefined);
      setTossing(null);
      if (answer.kind !== "done") {
        setItems(await takeInventory()); // it changed elsewhere: show what's really there
        return answer.message;
      }
      setItems(answer.answer.items);
      onToast?.({ icon: itemIcon(item.itemId), text: `−${n.toLocaleString("en-US")} ${nameFor(item.itemId, n)}` });
      return null;
    });

  const toolsOf = (item: InventoryItem) => (myTools ?? []).filter((t) => t.itemId === item.itemId);

  const eatButton = (item: InventoryItem) => {
    const food = foodInfo(item.itemId);
    if (!food) return null;
    const verb = isDrink(item.itemId) ? "Drink" : "Eat"; // COOK-7
    const why = inBattle ? `You're in a battle. ${verb} from its Item button.` : stats ? noUse(food, stats) : null;
    return (
      <>
        <button type="button" disabled={busy || why !== null} onClick={() => void eat(item)} className={primary}>
          {verb}
        </button>
        {why && <p role="status" className="text-center text-sm text-bark/80">{why}</p>}
      </>
    );
  };
  const sellButton = (item: InventoryItem, look: string, before?: () => void) => {
    const buyer = buyerOf(item.itemId);
    if (!buyer || !onGo) return null;
    return (
      <button
        type="button"
        onClick={() => {
          before?.();
          onGo(buyer);
        }}
        className={look}
      >
        Sell at {BUYER_NAME[buyer]}&apos;s
      </button>
    );
  };
  const said = (item: InventoryItem) => refusal?.itemId === item.itemId && <p role="status" className="text-center text-sm font-semibold">{refusal.text}</p>;

  // BAG-4: one main button: food's, a tool's, or the shop's.
  const panel = (item: InventoryItem, more: () => void) => {
    const mine = toolsOf(item);
    if (toolInfo(item.itemId)) {
      const used = mine.find((t) => t.inUse);
      const only = mine.length === 1 ? mine[0]! : null;
      return (
        <>
          {used && <p className="text-center text-sm font-semibold text-orchard">In use · {usesText(used)}</p>}
          {only && !only.inUse && !inBattle && (
            <button type="button" disabled={busy} onClick={() => void use(only)} className={primary}>
              Use
            </button>
          )}
          {!only && mine.length > 0 && (
            <button type="button" onClick={more} className={primary}>
              See each one
            </button>
          )}
          {said(item)}
        </>
      );
    }
    return (
      <>
        {foodInfo(item.itemId) ? eatButton(item) : sellButton(item, primary)}
        {said(item)}
      </>
    );
  };

  const card = (item: InventoryItem, closed: () => void) => {
    const mine = toolsOf(item);
    const tool = toolInfo(item.itemId);
    const canToss = canThrowAway(item.itemId) && !inBattle;
    return (
      <ItemCard item={item} inUse={tool && inUse(tool.kind, myTools)} onClosed={() => { setTossing(null); closed(); }}>
        {(close) => (
          <div className="flex flex-col gap-2">
            {tool ? (
              <ToolRows
                label="Each one"
                tools={mine}
                actions={(t) => (
                  <>
                    {!t.inUse && !inBattle && (
                      <button type="button" disabled={busy} onClick={() => void use(t)} className={secondary}>
                        Use
                      </button>
                    )}
                    {canToss && (
                      <button type="button" disabled={busy} onClick={() => setAsking({ item, n: 1, tool: t })} className={danger}>
                        Throw away
                      </button>
                    )}
                  </>
                )}
              />
            ) : (
              <>
                {eatButton(item)}
                {sellButton(item, secondary, close)}
                {canToss &&
                  (tossing === item.itemId ? (
                    <HowMany max={item.quantity} name={itemName(item.itemId)}>
                      {(n) => (
                        <button type="button" disabled={busy || n === null} onClick={() => setAsking({ item, n: n! })} className={danger}>
                          Throw away{n === null ? "" : ` ${n.toLocaleString("en-US")}`}
                        </button>
                      )}
                    </HowMany>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => (item.quantity === 1 ? setAsking({ item, n: 1 }) : setTossing(item.itemId))} className={danger}>
                      Throw away
                    </button>
                  ))}
              </>
            )}
            {said(item)}
          </div>
        )}
      </ItemCard>
    );
  };

  return (
    <>
      <Inventory label="Your items" items={things} panel={panel} card={card} />
      {/* BAG-9: asks again, in red. */}
      {asking && (
        <ConfirmDialog
          title={`Throw away ${asking.n.toLocaleString("en-US")} ${itemName(asking.item.itemId as ItemId)}?`}
          text={`${asking.tool ? `This one has ${usesText(asking.tool)}. ` : ""}You can't get ${asking.n === 1 ? "it" : "them"} back.`}
          confirmLabel="Throw away"
          cancelLabel="Keep"
          onConfirm={() => {
            setAsking(null);
            void toss(asking);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
    </>
  );
}
