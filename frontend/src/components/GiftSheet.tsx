import { balance } from "@shared/balance";
import { type InventoryItem, itemName, nameFor, medalOf } from "@shared/items";
import { type OwnedTool, toolInfo } from "@shared/tools";
import { useState } from "react";
import { sendGift } from "../api";
import { type Thing, isOneOf, nameOf } from "../enchanted";
import { itemIcon } from "../icons";
import { useMyTools } from "../myTools";
import { useSpare } from "./AvatarScenes";
import HowMany from "./HowMany";
import Inventory from "./Inventory";
import ItemCard from "./ItemCard";
import Sheet, { sheetBody } from "./Sheet";
import type { Toast } from "./Toasts";
import ToolMove from "./ToolMove";

// GUILDUI-9: "Send a gift" on a guildmate's page: something from the Bag, how many, and off it goes by mail (GUILD-10).
export default function GiftSheet({ guildId, memberId, name, bag, onItems, onToast, onOffline }: {
  guildId: string;
  memberId: string;
  name: string;
  bag: InventoryItem[] | null;
  onItems?: (items: InventoryItem[]) => void;
  onToast?: (toast: Toast) => void;
  onOffline: () => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [giving, setGiving] = useState<Thing | null>(null);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const tools = useMyTools(bag);
  // GUILD-10: Trusty tools and Medals can't be sent (GUILD-11).
  const mine = useSpare(bag ?? []).filter((i) => !toolInfo(i.itemId)?.lasting && !medalOf(i.itemId));

  const send = async (item: Thing, n: number, which: OwnedTool | undefined, close: () => void) => {
    if (busy) return;
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await sendGift(guildId, memberId, item.itemId, n, which);
      if (answer.kind === "done") {
        onItems?.(answer.answer.items);
        onToast?.({ icon: itemIcon(item.itemId), text: `Sent ${name} ${n.toLocaleString("en-US")} ${which ? nameOf(which) : nameFor(item.itemId, n)}` });
      } else setRefusal(answer.message);
      setBusy(false);
      close();
    } catch {
      onOffline();
    }
  };

  return (
    <>
      <button type="button" disabled={busy || mine.length === 0} onClick={() => setChoosing(true)} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600">
        Send a gift
      </button>
      {refusal && (
        <p role="status" className="text-center font-semibold text-peach-600">
          {refusal}
        </p>
      )}
      {choosing && (
        <Sheet labelledBy="gift-title" onClosed={() => setChoosing(false)}>
          {(close) => (
            <div className={sheetBody}>
              <h2 id="gift-title" className="font-rounded text-xl font-bold">
                A gift for {name}
              </h2>
              <Inventory
                label="Your Bag"
                items={mine}
                tools={tools}
                onPick={(item) => {
                  setGiving(item);
                  setChoosing(false);
                }}
              />
              <button type="button" onClick={close} className="min-h-11 w-full rounded-xl px-6 font-semibold text-bark/70">
                Close
              </button>
            </div>
          )}
        </Sheet>
      )}
      {giving && (
        <ItemCard item={giving} onClosed={() => setGiving(null)}>
          {(close) =>
            toolInfo(giving.itemId) ? (
              <ToolMove item={giving} word="Send" tools={(tools ?? []).filter((t) => isOneOf(t, giving))} busy={busy} onMove={(n, which) => void send(giving, n, which, close)} />
            ) : (
              <HowMany max={Math.min(giving.quantity, balance.guilds.maxMove)} name={itemName(giving.itemId)}>
                {(n) => (
                  <button type="button" disabled={busy || n === null} onClick={() => void send(giving, n!, undefined, close)} className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600">
                    Send{n !== null && ` ${n.toLocaleString("en-US")}`}
                  </button>
                )}
              </HowMany>
            )
          }
        </ItemCard>
      )}
    </>
  );
}
