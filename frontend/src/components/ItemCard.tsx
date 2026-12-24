import { peachies } from "@shared/money";
import { type BagItemId, type InventoryItem, itemName } from "@shared/items";
import { type OwnedTool, toolInfo } from "@shared/tools";
import type { ReactNode } from "react";
import { itemIcon } from "../icons";
import { buyerOf } from "../itemInfo";
import { compare, doesOf, gradeOf, kindName, placeOf, priceOf, usedIn } from "../inventory";
import { RARITY_COLOR } from "../rarity";
import Sheet from "./Sheet";

// Everything the game knows about one item, docs/ux/inventory.md (INV-6, INV-7). The place it's opened from adds what
// can be done with it. A line with nothing to say isn't there.

export const BUYER_NAME = { gill: "Gill", rocky: "Rocky", petunia: "Petunia", walter: "Walter", marnie: "Marnie", daisy: "Daisy" } as const;

/** "Gill pays 15 Peachies each", or null when nobody buys it. */
export function priceLine(id: BagItemId): string | null {
  const price = priceOf(id);
  return price === null ? null : `${BUYER_NAME[buyerOf(id)!]} pays ${peachies(price)} each`;
}

/** "Fish · Uncommon" on a soft patch; a rarity has its own color too (DS-18: the word says it). */
export function KindLabel({ id }: { id: BagItemId }) {
  const grade = gradeOf(id);
  return (
    <span data-testid="item-kind" className="inline-flex items-center gap-1.5 self-start rounded-full bg-peach-100/60 px-2.5 py-0.5 text-sm font-semibold">
      {grade?.rarity && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: RARITY_COLOR[grade.rarity] }} />}
      {kindName(id)}
      {grade && ` · ${grade.text}`}
    </span>
  );
}

const heading = "font-rounded text-base font-bold";

export default function ItemCard({ item, count = true, inUse, onClosed, children }: {
  item: InventoryItem;
  /** The number after its name; not for something the player may not have. */
  count?: boolean;
  /** INV-7: the player's own tool of this kind in use, to compare with. */
  inUse?: OwnedTool | null;
  onClosed: () => void;
  children?: (close: () => void) => ReactNode;
}) {
  const id = item.itemId;
  const does = doesOf(id);
  const price = priceLine(id);
  const makes = usedIn(id);
  const tool = toolInfo(id);
  const now = inUse && tool && inUse.itemId !== id ? toolInfo(inUse.itemId) : null;
  return (
    <Sheet labelledBy="item-card-title" onClosed={onClosed}>
      {(close) => (
        <div className="flex min-h-0 flex-col gap-3">
          <div className="-mx-1 flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-1">
            <div className="flex items-center gap-3 text-left">
              <img src={itemIcon(id)} alt="" width={80} height={80} className="h-20 w-20 shrink-0 rounded-2xl bg-peach-100 p-1" />
              <div className="flex min-w-0 flex-col gap-1">
                <h2 id="item-card-title" className="font-rounded text-xl font-bold leading-tight">
                  {itemName(id)}
                  {count && ` ×${item.quantity.toLocaleString("en-US")}`}
                </h2>
                <KindLabel id={id} />
              </div>
            </div>
            <div className="flex flex-col gap-1 text-left text-sm">
              {does && <p data-testid="item-does" className="font-semibold">{does}</p>}
              {id !== "gold" && <p data-testid="item-origin">{placeOf(id)}</p>}
              {price && <p data-testid="item-price">{price}</p>}
            </div>
            {now && (
              <section aria-labelledby="item-compare" className="flex flex-col gap-1 rounded-2xl bg-card p-3 text-left text-sm ring-1 ring-bark/10">
                <h3 id="item-compare" className={heading}>
                  Next to your {itemName(now.itemId)}
                </h3>
                <ul>
                  {compare(now, tool!).map((row) => (
                    <li key={row.what} className="flex justify-between gap-2">
                      <span>{row.what}</span>
                      <span className="tabular-nums">
                        {row.from} → <b>{row.to}</b> <span className={`font-semibold ${row.better ? "text-orchard" : "text-peach-600"}`}>{row.better ? "better" : "worse"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {makes.length > 0 && (
              <section aria-labelledby="item-used" className="flex flex-col gap-2 text-left">
                <h3 id="item-used" className={heading}>
                  Used in
                </h3>
                <ul aria-label="Used in" className="grid grid-cols-6 gap-1.5">
                  {makes.map((m) => (
                    <li key={m}>
                      <img src={itemIcon(m)} alt={itemName(m)} title={itemName(m)} width={44} height={44} className="aspect-square w-full rounded-lg bg-peach-100" />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {children?.(close)}
          </div>
          <button type="button" onClick={close} className="min-h-11 min-w-11 w-full shrink-0 rounded-xl px-6 font-semibold text-bark/70">
            Close
          </button>
        </div>
      )}
    </Sheet>
  );
}
