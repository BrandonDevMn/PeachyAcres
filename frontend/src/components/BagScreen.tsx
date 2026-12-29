import { canThrowAway } from "@shared/discards";
import { foodInfo, isDrink, noUse } from "@shared/food";
import { type InventoryItem, type ItemId, itemName, nameFor } from "@shared/items";
import { peachies } from "@shared/money";
import { type BuyerId, buyerOf, priceOf } from "@shared/selling";
import { type OwnedTool, toolInfo } from "@shared/tools";
import type { PlayerStats } from "@shared/types";
import { useEffect, useState } from "react";
import { eatItem, getInventory, pickTool, sellTo, takeInventory, throwAway } from "../api";
import { itemIcon, personIcon } from "../icons";
import { gainText } from "../itemInfo";
import { worthOf } from "../inventory";
import { type Thing, isOneOf, nameOf, thingKey } from "../enchanted";
import { inUse, useMyTools } from "../myTools";
import { BUYERS, firstName } from "../shopkeepers";
import { useSpare } from "./AvatarScenes";
import ConfirmDialog from "./ConfirmDialog";
import HowMany from "./HowMany";
import Inventory from "./Inventory";
import ItemCard from "./ItemCard";
import type { Toast } from "./Toasts";
import ToolRows, { usesText } from "./ToolRows";

// The Bag, docs/ux/bag-and-you.md (BAG-1 to BAG-11): the inventory (docs/ux/inventory.md) with what a player can do with their
// own things: eat, put a tool in use, sell, throw away. A shop's Sell button opens it with only what that shop buys. The server decides all of it.

const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-4 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 w-full rounded-xl px-4 font-semibold text-peach-600 ring-2 ring-peach-600 disabled:opacity-50";
const danger = "min-h-11 min-w-11 w-full rounded-xl px-4 font-semibold text-red-700 ring-2 ring-red-700 disabled:opacity-50";

export default function BagScreen({
  initialItems = null,
  onOffline,
  onItems,
  buyer,
  stats,
  inBattle = false,
  onStats,
  onToast,
}: {
  /** The Bag as the game last read it, shown at once and then refreshed (bug 2026-12-19). */
  initialItems?: InventoryItem[] | null;
  onOffline: () => void;
  onItems?: (items: InventoryItem[]) => void;
  /** BAG-11: opened from this shop, so only what it buys. */
  buyer?: BuyerId;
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
  /** BAG-12: a tool about to be sold. */
  const [selling, setSelling] = useState<OwnedTool | null>(null);
  const [asking, setAsking] = useState<{ item: InventoryItem; n: number; tool?: OwnedTool } | null>(null);
  const myTools = useMyTools(items);
  const spare = useSpare(items ?? []);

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
  // BAG-2, BAG-11.
  const things = buyer ? items.filter((i) => buyerOf(i.itemId) === buyer) : items;
  if (things.length === 0) return <p className="pt-5 text-center text-stone-600">{buyer ? BUYERS[buyer].empty : "Your backpack is empty."}</p>;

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
      onToast?.({ icon: itemIcon(tool.itemId), text: `Using your ${nameOf(tool)}` });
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
      onToast?.({ icon: itemIcon(item.itemId), text: `−${n.toLocaleString("en-US")} ${tool ? nameOf(tool) : nameFor(item.itemId, n)}` });
      return null;
    });

  const toolsOf = (item: Thing) => (myTools ?? []).filter((t) => isOneOf(t, item));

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
  /** BAG-10: sold from here, at the shop's price. */
  const sell = (item: { itemId: string }, buyer: BuyerId, n: number, tool?: OwnedTool) =>
    run(item.itemId, async () => {
      const answer = await sellTo(buyer, { itemId: item.itemId as ItemId, quantity: n, ...(tool && { toolId: tool.id }) });
      if (answer.kind !== "sold") {
        setItems(await getInventory()); // it changed elsewhere: show what's really there
        return answer.message;
      }
      setItems(answer.sale.items);
      onToast?.({ icon: personIcon(BUYERS[buyer].portrait), text: `+${peachies(answer.sale.goldEarned)}`, says: BUYERS[buyer].catchphrase });
      return null;
    });
  const sellButton = (item: InventoryItem, loose: number) => {
    const to = buyerOf(item.itemId);
    if (!to || loose < 1) return null; // AVATAR-28
    return (
      // What's left starts at 1 again.
      <HowMany key={loose} max={loose} name={itemName(item.itemId)}>
        {(n) => (
          <button type="button" disabled={busy || n === null} onClick={() => void sell(item, to, n!)} className={foodInfo(item.itemId) ? secondary : primary}>
            Sell{n === null ? "" : ` ${n.toLocaleString("en-US")} for ${peachies(n * priceOf(item.itemId)!)}`}
          </button>
        )}
      </HowMany>
    );
  };
  const said = (item: InventoryItem) => refusal?.itemId === item.itemId && <p role="status" className="text-center text-sm font-semibold">{refusal.text}</p>;

  const useButton = (t: OwnedTool, look: string) =>
    !t.inUse &&
    !inBattle && (
      <button type="button" disabled={busy} onClick={() => void use(t)} className={look}>
        Use
      </button>
    );
  /** BAG-12: a tool sells for the uses it has left. */
  const sellTool = (t: OwnedTool) => {
    const price = worthOf(t);
    return (
      price !== null &&
      !inBattle && (
        <button type="button" disabled={busy} onClick={() => setSelling(t)} className={secondary}>
          Sell for {peachies(price)}
        </button>
      )
    );
  };
  const tossTool = (item: InventoryItem, t: OwnedTool) =>
    canThrowAway(item.itemId) &&
    !inBattle && (
      <button type="button" disabled={busy} onClick={() => setAsking({ item, n: 1, tool: t })} className={danger}>
        Throw away
      </button>
    );

  // BAG-4: what can be done, at the bottom of the card. Of several of a tool, each has its own buttons in Yours.
  const card = (item: Thing, closed: () => void) => {
    const mine = toolsOf(item);
    const tool = toolInfo(item.itemId);
    const only = mine.length === 1 ? mine[0]! : null;
    const several = mine.length > 1;
    // AVATAR-28: the one being worn stays.
    const loose = spare.find((i) => i.itemId === item.itemId)?.quantity ?? 0;
    return (
      <ItemCard
        key={thingKey(item)}
        item={item}
        bag={items}
        inUse={tool && inUse(tool.kind, myTools)}
        yours={
          tool && mine.length > 0 ? (
            <ToolRows
              label="Each one"
              tools={mine}
              actions={(t) =>
                several && (
                  <>
                    {useButton(t, secondary)}
                    {sellTool(t)}
                    {tossTool(item, t)}
                  </>
                )
              }
            />
          ) : undefined
        }
        onClosed={() => {
          setTossing(null);
          closed();
        }}
      >
        {() => (
          <>
            {tool ? (
              <>
                {only?.inUse && <p className="text-sm font-semibold text-orchard">In use</p>}
                {several && <p className="text-sm text-bark/80">Use, sell or throw one away under Yours.</p>}
                {only && (
                  <div className="flex gap-2">
                    {useButton(only, primary)}
                    {sellTool(only)}
                    {tossTool(item, only)}
                  </div>
                )}
              </>
            ) : (
              <>
                {loose < item.quantity && <p className="text-sm font-semibold text-orchard">You're wearing it</p>}
                {eatButton(item)}
                {tossing !== item.itemId && sellButton(item, loose)}
                {canThrowAway(item.itemId) &&
                  loose > 0 &&
                  !inBattle &&
                  (tossing === item.itemId ? (
                    <HowMany key={loose} max={loose} name={itemName(item.itemId)}>
                      {(n) => (
                        <button type="button" disabled={busy || n === null} onClick={() => setAsking({ item, n: n! })} className={danger}>
                          Throw away{n === null ? "" : ` ${n.toLocaleString("en-US")}`}
                        </button>
                      )}
                    </HowMany>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => (loose === 1 ? setAsking({ item, n: 1 }) : setTossing(item.itemId))} className={danger}>
                      Throw away
                    </button>
                  ))}
              </>
            )}
            {said(item)}
          </>
        )}
      </ItemCard>
    );
  };

  return (
    <>
      <Inventory label={buyer ? BUYERS[buyer].listLabel : "Your items"} items={things} selling={!buyer} buyer={buyer} tools={myTools} card={card} />
      {selling && (
        <ConfirmDialog
          title={`Sell your ${nameOf(selling)} for ${peachies(worthOf(selling)!)}?`}
          text={`${usesText(selling)}. ${selling.rune ? `Its rune goes with it, and ${firstName(buyerOf(selling.itemId)!)} pays nothing more for one. ` : ""}You can't get it back.`}
          confirmLabel="Sell"
          cancelLabel="Keep"
          onConfirm={() => {
            setSelling(null);
            void sell(selling, buyerOf(selling.itemId)!, 1, selling);
          }}
          onCancel={() => setSelling(null)}
        />
      )}
      {/* BAG-9: asks again, in red. */}
      {asking && (
        <ConfirmDialog
          title={`Throw away ${asking.n.toLocaleString("en-US")} ${asking.tool ? nameOf(asking.tool) : itemName(asking.item.itemId as ItemId)}?`}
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
