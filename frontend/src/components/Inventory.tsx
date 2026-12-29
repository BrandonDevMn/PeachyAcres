import type { InventoryItem } from "@shared/items";
import { type OwnedTool, toolInfo } from "@shared/tools";
import { rarityOf } from "@shared/fish";
import { peachies } from "@shared/money";
import { type BuyerId, buyerOf, priceOf } from "@shared/selling";
import { type ReactNode, useState } from "react";
import { itemIcon, personIcon } from "../icons";
import { type Category, CATEGORY_NAME, categoryOf } from "../itemInfo";
import { type Look, SORTS, SORT_NAME, type Sort, TOOLS_FROM, type View, categoriesIn, lineOf, matches, saveLook, savedLook, sorted } from "../inventory";
import { type Thing, glowOf, nameOf, takenApart, thingKey } from "../enchanted";
import { BUYERS, BUYER_IDS, firstName } from "../shopkeepers";
import { RARITY_COLOR, RARITY_NAME } from "../rarity";
import ItemPicture from "./ItemPicture";

// The one inventory, docs/ux/inventory.md (INV): every place that shows or picks items uses this. A place says which
// items there are and either what a tap picks (`onPick`, in pop-ups) or the card a tap opens (`card`).

/** What one item says in a list to pick from, when it isn't the usual. */
export interface RowWords {
  name?: string;
  line?: string;
  /** Why it can't be picked: dimmed, and said in place of the line. */
  why?: string | null;
  /** The word on the row's button, such as "Eat". */
  verb?: string;
  /** What VoiceOver reads for the row. */
  label?: string;
}

const Glyph = ({ d, size = 22 }: { d: string; size?: number }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    <path d={d} />
  </svg>
);
const VIEW_GLYPH: Record<View, string> = { grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", list: "M4 6h16M4 12h16M4 18h16" };
const round = "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-bark ring-1 ring-peach-600/30 active:bg-peach-100";
const chip = "flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1";
const chipOn = "bg-peach-600 text-white ring-peach-600";
const chipOff = "bg-card text-bark ring-peach-600/25";

/** INV-16: a fish's rarity, at the bottom left of its picture. Nothing else has one. */
function RarityDot({ id }: { id: string }) {
  const rarity = rarityOf(id);
  return rarity && <span aria-hidden="true" data-testid="rarity-dot" className="absolute bottom-1 left-1 h-3 w-3 rounded-full ring-2 ring-white" style={{ backgroundColor: RARITY_COLOR[rarity] }} />;
}

export default function Inventory({ label, items: stacks, counts = true, view: only, onPick, words, busy = false, selling = false, buyer, tools, card }: {
  label: string;
  items: readonly InventoryItem[];
  /** The numbers; not for the list of every item there is. */
  counts?: boolean;
  /** Always this view, with no button for the other. */
  view?: View;
  /** INV-9: a tap picks it. Without this a tap opens the card (INV-6). */
  onPick?: (item: Thing) => void;
  words?: (item: InventoryItem) => RowWords;
  busy?: boolean;
  /** INV-15: a "Sell" chip, for the player's own things. */
  selling?: boolean;
  /** BAG-11: only what this shop buys, with its chip locked on. The items given are already only those. */
  buyer?: BuyerId;
  /** MAGICUI-5: the tools among these, one by one, so enchanted ones stand on their own. */
  tools?: readonly OwnedTool[] | null;
  /** The open item's card (INV-6). */
  card?: (item: Thing, closed: () => void) => ReactNode;
}) {
  const items = takenApart(stacks, tools);
  const [look, setLook] = useState<Look>(savedLook);
  const [typed, setTyped] = useState("");
  const [filter, setFilter] = useState<Category | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [sellTo, setSellTo] = useState<BuyerId | "anyone" | null>(null);
  const change = (next: Partial<Look>) => {
    const now = { ...look, ...next };
    setLook(now);
    saveLook(now);
  };

  const many = items.length > TOOLS_FROM;
  const view = only ?? look.view;
  // INV-15: who buys something here, and who's chosen; what's chosen can go while it is.
  const buyers = selling ? BUYER_IDS.filter((id) => items.some((i) => buyerOf(i.itemId) === id)) : [];
  const to = buyers.length === 0 || sellTo === null ? null : sellTo !== "anyone" && !buyers.includes(sellTo) ? "anyone" : sellTo;
  const pricing = to !== null || buyer !== undefined;
  const offered = to === null ? items : items.filter((i) => (to === "anyone" ? buyerOf(i.itemId) !== null : buyerOf(i.itemId) === to));
  const present = categoriesIn(offered);
  const chips = buyer !== undefined || buyers.length > 0 || (present.length > 1 && (many || !onPick));
  // The last of a category can go while it's chosen.
  const chosen = filter !== "all" && present.includes(filter) ? filter : "all";
  const search = many ? typed.trim() : "";
  const shown = sorted(
    offered.filter((i) => (chosen === "all" || categoryOf(i.itemId) === chosen) && matches(i.itemId, search, nameOf(i))),
    many ? look.sort : "kind",
  );
  const open = onPick ? null : (items.find((i) => thingKey(i) === openId) ?? null);
  const tap = (item: Thing) => {
    if (onPick) onPick(item);
    else setOpenId(thingKey(item));
  };

  /** INV-16: read aloud, since the dot is only a color. */
  const rare = (item: Thing) => {
    const rarity = rarityOf(item.itemId);
    return rarity ? `, ${RARITY_NAME[rarity]}` : "";
  };
  const attrs = (item: Thing, w: RowWords) => ({
    type: "button" as const,
    "aria-label": (w.label ?? (counts ? `${nameOf(item)}, ${item.quantity}` : nameOf(item))) + rare(item),
    disabled: busy || !!w.why,
    onClick: () => tap(item),
  });
  const ring = (item: Thing) => (thingKey(item) === openId ? "ring-3 ring-peach-600" : "");

  return (
    <div className={`flex flex-col gap-3 ${onPick ? "min-h-0 text-left" : ""}`}>
      {chips && (
        <div role="group" aria-label="Categories" className={`flex shrink-0 gap-2 overflow-x-auto py-1 ${onPick ? "" : "-mx-3 px-3"}`}>
          {buyer ? (
            <span className={`${chip} ${chipOn}`}>
              <img src={personIcon(BUYERS[buyer].portrait)} alt="" width={28} height={28} className="h-7 w-7 rounded-lg bg-peach-100" />
              {firstName(buyer)} buys
              <Glyph d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" size={16} />
            </span>
          ) : (
            <button
              type="button"
              aria-pressed={chosen === "all" && to === null}
              onClick={() => {
                setFilter("all");
                setSellTo(null);
              }}
              className={`${chip} ${chosen === "all" && to === null ? chipOn : chipOff}`}
            >
              {CATEGORY_NAME.all}
            </button>
          )}
          {buyers.length > 0 && (
            <button type="button" aria-pressed={to !== null} onClick={() => setSellTo(to === null ? "anyone" : null)} className={`${chip} ${to !== null ? chipOn : chipOff}`}>
              <img src={itemIcon("gold")} alt="" width={28} height={28} className="h-7 w-7" />
              Sell
            </button>
          )}
          {/* With only one there's nothing to choose. A second tap lets go of it. */}
          {present.length > 1 &&
            present.map((c) => (
              <button key={c} type="button" aria-pressed={c === chosen} onClick={() => setFilter(c === chosen ? "all" : c)} className={`${chip} ${c === chosen ? chipOn : chipOff}`}>
                <img src={itemIcon(offered.find((i) => categoryOf(i.itemId) === c)!.itemId)} alt="" width={28} height={28} className="h-7 w-7" />
                {CATEGORY_NAME[c]}
              </button>
            ))}
        </div>
      )}

      {to !== null && (
        <div role="group" aria-label="Who buys it" className="-mx-3 flex shrink-0 gap-2 overflow-x-auto px-3 py-1">
          {(["anyone", ...buyers] as const).map((id) => (
            <button key={id} type="button" aria-pressed={id === to} onClick={() => setSellTo(id)} className={`${chip} ${id === to ? chipOn : chipOff}`}>
              {id !== "anyone" && <img src={personIcon(BUYERS[id].portrait)} alt="" width={28} height={28} className="h-7 w-7 rounded-lg bg-peach-100" />}
              {id === "anyone" ? "Anyone" : `${firstName(id)} buys`}
            </button>
          ))}
        </div>
      )}

      {many && (
        <div className="flex shrink-0 items-center gap-2">
          <label className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-xl bg-card px-2.5 text-bark ring-1 ring-peach-600/25 focus-within:ring-2 focus-within:ring-peach-600">
            <Glyph d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 20 20" size={20} />
            <input
              type="search"
              aria-label="Search items"
              placeholder="Search"
              autoComplete="off"
              autoCorrect="off"
              enterKeyHint="search"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="min-h-11 w-full min-w-0 bg-transparent outline-none"
            />
          </label>
          <select aria-label="Sort by" value={look.sort} onChange={(e) => change({ sort: e.target.value as Sort })} className="min-h-11 shrink-0 rounded-xl bg-card px-2 text-base font-semibold text-bark ring-1 ring-peach-600/25">
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {SORT_NAME[s]}
              </option>
            ))}
          </select>
          {!only && (
            <button type="button" aria-label={view === "grid" ? "Show as a list" : "Show as a grid"} onClick={() => change({ view: view === "grid" ? "list" : "grid" })} className={`${round} bg-card`}>
              <Glyph d={VIEW_GLYPH[view === "grid" ? "list" : "grid"]} />
            </button>
          )}
        </div>
      )}

      {shown.length === 0 && search !== "" ? (
        <div role="status" className="flex flex-col items-center gap-2 py-4 text-center text-bark/80">
          <p>Nothing matches.</p>
          <button type="button" onClick={() => { setTyped(""); setFilter("all"); setSellTo(null); }} className="min-h-11 min-w-11 rounded-xl px-4 font-semibold text-peach-600 ring-2 ring-peach-600">
            Clear
          </button>
        </div>
      ) : view === "grid" ? (
        <ul aria-label={label} className={`grid grid-cols-5 gap-2 ${onPick ? "-mx-1 min-h-0 overflow-y-auto overscroll-contain p-1" : ""}`}>
          {shown.map((item) => (
            <li key={thingKey(item)}>
              <button {...attrs(item, words?.(item) ?? {})} className={`relative block min-h-11 min-w-11 w-full rounded-xl bg-peach-100 disabled:opacity-50 ${ring(item)}`}>
                <img src={itemIcon(item.itemId)} alt="" width={64} height={64} className={`block aspect-square w-full p-0.5 ${glowOf(item.rune)}`} />
                <RarityDot id={item.itemId} />
                {counts && (
                  <span className="absolute bottom-0.5 right-0.5 min-w-5 rounded-md bg-peach-600 px-1 text-center text-xs font-bold leading-5 tabular-nums text-white">{item.quantity.toLocaleString("en-US")}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul aria-label={label} className={`flex flex-col gap-2 ${onPick ? "-mx-1 min-h-0 overflow-y-auto overscroll-contain p-1" : ""}`}>
          {shown.map((item) => {
            const w = words?.(item) ?? {};
            return (
              <li key={thingKey(item)} className="shrink-0">
                <button {...attrs(item, w)} className={`flex min-h-14 min-w-11 w-full items-center gap-3 rounded-2xl bg-card p-2 text-left shadow-sm active:bg-peach-100 ${ring(item) || "ring-1 ring-bark/10"}`}>
                  <span className={`relative shrink-0 ${w.why ? "opacity-50" : ""}`}>
                    <ItemPicture id={item.itemId} size={48} glows={item.rune} className="h-12 w-12 rounded-xl bg-peach-100" />
                    <RarityDot id={item.itemId} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">
                      {w.name ?? nameOf(item)}
                      {counts && w.name === undefined && ` ×${item.quantity.toLocaleString("en-US")}`}
                    </span>
                    <span className="block text-sm text-bark/80">{w.why ?? w.line ?? (pricing ? `${peachies(priceOf(item.itemId)!)} ${toolInfo(item.itemId) ? "for a new one" : "each"}` : lineOf(item.itemId, item.rune))}</span>
                  </span>
                  {w.verb && <span className={`flex min-h-11 shrink-0 items-center rounded-xl px-4 font-semibold ${busy || w.why ? "bg-stone-300 text-stone-600" : "bg-peach-600 text-white"}`}>{w.verb}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open && card?.(open, () => setOpenId(null))}
    </div>
  );
}
