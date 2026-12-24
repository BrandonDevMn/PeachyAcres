import { type InventoryItem, itemName } from "@shared/items";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { itemIcon } from "../icons";
import { type Category, CATEGORY_NAME, categoryOf } from "../itemInfo";
import { type Look, SORTS, SORT_NAME, type Sort, TOOLS_FROM, type View, categoriesIn, doesOf, lineOf, matches, placeOf, saveLook, savedLook, sorted } from "../inventory";
import { ITEM_PANEL_SLOT } from "./AppShell";
import { KindLabel, priceLine } from "./ItemCard";

// The one inventory, docs/ux/inventory.md (INV): every place that shows or picks items uses this. A place says which
// items there are and either what a tap picks (`onPick`, in pop-ups) or what its panel and card can do (`panel`, `card`).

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

const Glyph = ({ d, size = 22, thick = 2.5 }: { d: string; size?: number; thick?: number }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={thick} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    <path d={d} />
  </svg>
);
const VIEW_GLYPH: Record<View, string> = { grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", list: "M4 6h16M4 12h16M4 18h16" };
const round = "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-bark ring-1 ring-peach-600/30 active:bg-peach-100";
/** Room for the panel and the footer bar, so the last row scrolls clear and a tapped item is never behind them. */
const clearOfPanel = "scroll-mb-[calc(env(safe-area-inset-bottom)+20rem)] scroll-mt-28";

export default function Inventory({ label, items, counts = true, view: only, onPick, words, busy = false, panel, card }: {
  label: string;
  items: readonly InventoryItem[];
  /** The numbers; not for the list of every item there is. */
  counts?: boolean;
  /** Always this view, with no button for the other. */
  view?: View;
  /** INV-9: a tap picks it. Without this a tap opens the panel (INV-12). */
  onPick?: (item: InventoryItem) => void;
  words?: (item: InventoryItem) => RowWords;
  busy?: boolean;
  /** The main thing to do with the open item; `more` opens its card. */
  panel?: (item: InventoryItem, more: () => void) => ReactNode;
  /** The open item's card (INV-6). */
  card?: (item: InventoryItem, closed: () => void) => ReactNode;
}) {
  const [look, setLook] = useState<Look>(savedLook);
  const [typed, setTyped] = useState("");
  const [filter, setFilter] = useState<Category | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const openTile = useRef<HTMLButtonElement | null>(null);
  const change = (next: Partial<Look>) => {
    const now = { ...look, ...next };
    setLook(now);
    saveLook(now);
  };

  // INV-12: the item that was tapped scrolls up from behind the panel.
  useEffect(() => {
    if (openId) openTile.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [openId]);

  const many = items.length > TOOLS_FROM;
  const view = only ?? look.view;
  const present = categoriesIn(items);
  const chips = present.length > 1 && (many || !onPick);
  // The last of a category can go while it's chosen.
  const chosen = chips && filter !== "all" && present.includes(filter) ? filter : "all";
  const search = many ? typed.trim() : "";
  const shown = sorted(
    items.filter((i) => (chosen === "all" || categoryOf(i.itemId) === chosen) && matches(i.itemId, search)),
    many ? look.sort : "kind",
  );
  const open = onPick ? null : (items.find((i) => i.itemId === openId) ?? null);
  const close = () => {
    setOpenId(null);
    setMore(false);
  };
  const tap = (item: InventoryItem) => {
    if (onPick) onPick(item);
    else if (item.itemId === openId) close();
    else setOpenId(item.itemId);
  };

  const attrs = (item: InventoryItem, w: RowWords) => ({
    type: "button" as const,
    ref: item.itemId === openId ? openTile : undefined,
    "aria-label": w.label ?? (counts ? `${itemName(item.itemId)}, ${item.quantity}` : itemName(item.itemId)),
    "aria-pressed": onPick ? undefined : item.itemId === openId,
    disabled: busy || !!w.why,
    onClick: () => tap(item),
  });
  const ring = (item: InventoryItem) => (item.itemId === openId ? "ring-3 ring-peach-600" : "");

  return (
    <div className={`flex flex-col gap-3 ${onPick ? "min-h-0 text-left" : ""}`}>
      {chips && (
        <div role="group" aria-label="Categories" className={`flex shrink-0 gap-2 overflow-x-auto py-1 ${onPick ? "" : "-mx-3 px-3"}`}>
          {(["all", ...present] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === chosen}
              onClick={() => setFilter(c)}
              className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ${c === chosen ? "bg-peach-600 text-white ring-peach-600" : "bg-card text-bark ring-peach-600/25"}`}
            >
              {c !== "all" && <img src={itemIcon(items.find((i) => categoryOf(i.itemId) === c)!.itemId)} alt="" width={28} height={28} className="h-7 w-7" />}
              {CATEGORY_NAME[c]}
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
          <button type="button" onClick={() => { setTyped(""); setFilter("all"); }} className="min-h-11 min-w-11 rounded-xl px-4 font-semibold text-peach-600 ring-2 ring-peach-600">
            Clear
          </button>
        </div>
      ) : view === "grid" ? (
        <ul aria-label={label} className={`grid grid-cols-5 gap-2 ${onPick ? "-mx-1 min-h-0 overflow-y-auto overscroll-contain p-1" : ""}`}>
          {shown.map((item) => (
            <li key={item.itemId}>
              <button {...attrs(item, words?.(item) ?? {})} className={`relative block min-h-11 min-w-11 w-full rounded-xl bg-peach-100 disabled:opacity-50 ${clearOfPanel} ${ring(item)}`}>
                <img src={itemIcon(item.itemId)} alt="" width={64} height={64} className="block aspect-square w-full p-0.5" />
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
              <li key={item.itemId} className="shrink-0">
                <button {...attrs(item, w)} className={`flex min-h-14 min-w-11 w-full items-center gap-3 rounded-2xl bg-card p-2 text-left shadow-sm active:bg-peach-100 ${clearOfPanel} ${ring(item) || "ring-1 ring-bark/10"}`}>
                  <img src={itemIcon(item.itemId)} alt="" width={48} height={48} className={`h-12 w-12 shrink-0 rounded-xl bg-peach-100 ${w.why ? "opacity-50" : ""}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">
                      {w.name ?? itemName(item.itemId)}
                      {counts && w.name === undefined && ` ×${item.quantity.toLocaleString("en-US")}`}
                    </span>
                    <span className="block text-sm text-bark/80">{w.why ?? w.line ?? lineOf(item.itemId)}</span>
                  </span>
                  {w.verb && <span className={`flex min-h-11 shrink-0 items-center rounded-xl px-4 font-semibold ${busy || w.why ? "bg-stone-300 text-stone-600" : "bg-peach-600 text-white"}`}>{w.verb}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open && <div aria-hidden="true" className="h-64" />}
      {open &&
        createPortal(
          <section aria-label={itemName(open.itemId)} data-testid="item-panel" className="item-panel pointer-events-auto mx-auto w-full max-w-[440px] px-1.5 pb-[calc(max(0.5rem,env(safe-area-inset-bottom))+4.5rem)]">
            <div className="flex flex-col gap-3 rounded-3xl bg-card p-3 text-bark shadow-xl ring-1 ring-peach-600/40">
              <div className="flex items-start gap-3">
                <img src={itemIcon(open.itemId)} alt="" width={80} height={80} className="h-20 w-20 shrink-0 rounded-2xl bg-peach-100 p-1" />
                <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                  <h2 className="font-rounded text-lg font-bold leading-tight">
                    {itemName(open.itemId)}
                    {counts && ` ×${open.quantity.toLocaleString("en-US")}`}
                  </h2>
                  <KindLabel id={open.itemId} />
                  {doesOf(open.itemId) && <p className="font-semibold">{doesOf(open.itemId)}</p>}
                  {open.itemId !== "gold" && !doesOf(open.itemId) && <p>{placeOf(open.itemId)}</p>}
                  {priceLine(open.itemId) && <p>{priceLine(open.itemId)}</p>}
                </div>
                <div className="flex flex-col gap-1.5">
                  <button type="button" aria-label="Close" onClick={close} className={round}>
                    <Glyph d="M6 6l12 12M18 6 6 18" />
                  </button>
                  {card && (
                    <button type="button" aria-label={`More about ${itemName(open.itemId)}`} onClick={() => setMore(true)} className={round}>
                      <Glyph d="M5 12h.01M12 12h.01M19 12h.01" thick={4.5} />
                    </button>
                  )}
                </div>
              </div>
              {/* A new item starts its number and buttons again. */}
              <div key={open.itemId} className="contents">{panel?.(open, () => setMore(true))}</div>
            </div>
          </section>,
          document.getElementById(ITEM_PANEL_SLOT) ?? document.body,
        )}
      {open && more && card?.(open, () => setMore(false))}
    </div>
  );
}
