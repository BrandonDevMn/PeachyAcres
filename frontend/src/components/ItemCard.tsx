import { peachies } from "@shared/money";
import { type BagItemId, type InventoryItem, itemName } from "@shared/items";
import { enchanted } from "@shared/magic";
import { type OwnedTool, toolInfo } from "@shared/tools";
import type { ReactNode } from "react";
import { itemIcon } from "../icons";
import { buyerOf, priceOf } from "@shared/selling";
import { compare, doesOf, gradeOf, kindName, placeOf, usedIn } from "../inventory";
import { type Thing, isOneOf, nameOf } from "../enchanted";
import { ownInfo } from "../myTools";
import { RARITY_COLOR } from "../rarity";
import { firstName } from "../shopkeepers";
import ItemPicture from "./ItemPicture";
import Sheet from "./Sheet";
import Tabs, { type Tab } from "./Tabs";

// Everything the game knows about one item, docs/ux/inventory.md (INV-6, INV-7, INV-14): what it is on top, its tabs, and
// at the bottom what can be done with it, which the place it's opened from gives. A line or tab with nothing to say isn't there.

/** "Gill pays 15 Peachies each", or null when nobody buys it. */
export function priceLine(id: BagItemId): string | null {
  const price = priceOf(id);
  if (price === null) return null;
  const tool = toolInfo(id);
  return `${firstName(buyerOf(id)!)} pays ${peachies(price)} ${tool ? "for a new one, less for a worn one, and nothing more for a rune" : "each"}`;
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

export default function ItemCard({ item, count = true, inUse, yours, bag, onClosed, children }: {
  /** With its rune when it's an enchanted tool (MAGICUI-5). */
  item: Thing;
  /** The number after its name; not for something the player may not have. */
  count?: boolean;
  /** INV-7: the player's own tool of this kind in use, to compare with. */
  inUse?: OwnedTool | null;
  /** INV-14: the Yours tab: the player's own tools of this kind and tier. */
  yours?: ReactNode;
  /** The player's own things, to say how many they have of what a recipe takes. */
  bag?: readonly InventoryItem[];
  onClosed: () => void;
  /** What can be done with it, at the bottom on every tab. */
  children?: (close: () => void) => ReactNode;
}) {
  const id = item.itemId;
  const does = doesOf(id, item.rune);
  const price = priceLine(id);
  const recipes = usedIn(id);
  const tool = enchanted(id, item.rune);
  const now = inUse && tool && !isOneOf(inUse, item) ? ownInfo(inUse) : null;
  const have = (ids: readonly string[]) => (bag ?? []).reduce((sum, i) => sum + (ids.includes(i.itemId) ? i.quantity : 0), 0);

  const about = (
    <div className="flex flex-col gap-1.5">
      {does && <p data-testid="item-does" className="font-semibold">{does}</p>}
      <p data-testid="item-origin">{id === "gold" ? "Spend them in town and on your farm. You can send them to a guildmate or put them in a guild's chest" : placeOf(id)}</p>
      {price && <p data-testid="item-price">{price}</p>}
    </div>
  );
  const tabs: Tab[] = [
    { name: "About", content: about },
    ...(yours ? [{ name: "Yours", content: yours }] : []),
    ...(now
      ? [
          {
            name: "Compare",
            content: (
              <>
                <h3 id="item-compare" className="pb-1 font-rounded text-base font-bold">
                  Next to your {nameOf(inUse!)}
                </h3>
                <ul aria-labelledby="item-compare" className="flex flex-col gap-1">
                  {compare(now, tool!).map((row) => (
                    <li key={row.what} className="flex justify-between gap-2">
                      <span>{row.what}</span>
                      <span className="tabular-nums">
                        {row.from} → <b>{row.to}</b> <span className={`font-semibold ${row.better ? "text-orchard" : "text-peach-600"}`}>{row.better ? "better" : "worse"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ),
          },
        ]
      : []),
    ...(recipes.length > 0
      ? [
          {
            name: "Used in",
            content: (
              <ul aria-label="Used in" className="flex flex-col gap-2">
                {recipes.map((r) => (
                  <li key={r.makes} className="flex items-center gap-3 rounded-2xl bg-card p-2 ring-1 ring-bark/10">
                    <img src={itemIcon(r.makes)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-tight">{itemName(r.makes)}</p>
                      {r.needs.map((need) => {
                        const mine = have(need.ids);
                        return (
                          <p key={need.icon} className="flex justify-between gap-2">
                            <span>
                              {need.n} {need.name}
                            </span>
                            {bag && <span className={`shrink-0 tabular-nums ${mine >= need.n ? "font-semibold text-orchard" : "text-bark/80"}`}>you have {mine.toLocaleString("en-US")}</span>}
                          </p>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
  ];

  return (
    <Sheet labelledBy="item-card-title" onClosed={onClosed}>
      {(close) => (
        <div data-testid="item-card" className="flex min-h-0 flex-col gap-3">
          <div className="flex shrink-0 items-center gap-3 text-left">
            <ItemPicture id={id} size={80} glows={item.rune} className="h-20 w-20 shrink-0 rounded-2xl bg-peach-100 p-1" />
            <div className="flex min-w-0 flex-col gap-1">
              <h2 id="item-card-title" className="font-rounded text-xl font-bold leading-tight">
                {nameOf(item)}
                {count && ` ×${item.quantity.toLocaleString("en-US")}`}
              </h2>
              <KindLabel id={id} />
            </div>
          </div>
          {tabs.length === 1 ? (
            <div className="text-left text-sm">{about}</div>
          ) : (
            <Tabs label={nameOf(item)} tabs={tabs} still />
          )}
          <div className="flex shrink-0 flex-col gap-2">
            {children?.(close)}
            <button type="button" onClick={close} className="min-h-11 min-w-11 w-full rounded-xl px-6 font-semibold text-bark/70">
              Close
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
