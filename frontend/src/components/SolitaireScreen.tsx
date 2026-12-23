import { peachies } from "@shared/money";
import { balance } from "@shared/balance";
import type { InventoryItem } from "@shared/items";
import type { PlayerStats } from "@shared/types";
import { type CSSProperties, type PointerEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getInventory, startSolitaire, winSolitaire } from "../api";
import { LOLA } from "../casino";
import { GAME_PICTURES, itemIcon } from "../icons";
import { randomBelow } from "../random";
import { type CardNo, type From, type Game, type Move, type Table, type To, cardOf, isAllUp, isWon, nextUp, play, saveGame, savedGame, suitOf, tableOf, taken } from "../solitaire";
import { findDeck, findWay } from "../solitaireDeal";
import { RANK_NAME, SUIT, SUIT_NAME } from "./cards";
import ConfirmDialog from "./ConfirmDialog";
import DealingPopup from "./DealingPopup";
import type { Toast } from "./Toasts";

// Solitaire at The Lucky Peach, docs/design/casino.md (CASINO-9 to CASINO-19). Only a new game and a
// win call the server; every move is played here (src/solitaire.ts).

const C = balance.casino;
/** How much of a card shows under the next one, in points (CASINO-14). */
const UP_STEP = 28;
const DOWN_STEP = 10;
const CARD_HEIGHT = 72;

const nameOf = (c: CardNo) => `${RANK_NAME[cardOf(c).rank]} of ${SUIT_NAME[cardOf(c).suit]}`;
const same = (a: From | null, b: From) => JSON.stringify(a) === JSON.stringify(b);

/** How far left each drawn card sits from the one on top of it, in % of the two columns they share. */
const FAN_STEP = 25;
const cardBox = "h-[72px] w-full rounded-md";
/** CASINO-19: around the cards a hint moves and the place they go. */
const HINTED = "ring-3 ring-sky-400";

function Face({ card, picked, hinted = false }: { card: CardNo; picked: boolean; hinted?: boolean }) {
  const { rank, suit } = cardOf(card);
  return (
    <span
      aria-hidden="true"
      className={`relative block ${cardBox} bg-white shadow-sm ${picked ? "ring-3 ring-amber-400" : hinted ? HINTED : "ring-1 ring-bark/25"} ${suitOf(card) % 2 ? "text-red-700" : "text-bark"}`}
    >
      <span className="absolute left-1 top-1 flex items-center gap-0.5 text-lg font-bold leading-none tracking-tighter">
        {rank}
        <span className="text-base leading-none">{SUIT[suit]}</span>
      </span>
      <span className="absolute bottom-1 right-1 text-3xl leading-none">{SUIT[suit]}</span>
    </span>
  );
}

const Back = () => <img src={GAME_PICTURES.cardBack} alt="" draggable={false} className={`${cardBox} block object-fill shadow-sm ring-1 ring-card/60`} />;

const Space = ({ children }: { children?: ReactNode }) => (
  <span aria-hidden="true" className={`flex ${cardBox} items-center justify-center border-2 border-dashed border-card/50 text-2xl text-card/70`}>
    {children}
  </span>
);

/** How far a finger moves before a press becomes a drag, in points. */
const DRAG_FROM = 8;
/** How long a wrong drop takes to slide back. */
export const SLIDE_BACK_MS = 180;

/** CASINO-18: between two cards going up by themselves. */
export const FINISH_STEP_MS = 70;
const prefersCalm = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A deal longer than this shows the hen (CASINO-17), who then stays long enough to be seen. */
export const SLOW_DEAL_MS = 400;
export const HEN_STAYS_MS = 700;

type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
/** How much two boxes overlap. */
export const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** CASINO-19: a hint in words. */
export function hintWords(t: Table, move: Move): string {
  if (move === "draw") return t.stock.length ? "Turn a card from the deck." : "Turn the deck over.";
  const card = nameOf(taken(t, move.from)![0]!);
  if (move.to.at === "piles") return `Move the ${card} to its pile.`;
  const on = t.columns[move.to.column]!.up.at(-1);
  return on === undefined ? `Move the ${card} to the empty column.` : `Move the ${card} onto the ${nameOf(on)}.`;
}

export interface SolitaireProps {
  /** Whose game it is: each farmer's waits apart. */
  farmer: string;
  stats: PlayerStats | undefined;
  onItems: (items: InventoryItem[]) => void;
  onStats: (stats: PlayerStats) => void;
  onToast?: (toast: Toast) => void;
  onOffline: () => void;
}

export default function SolitaireScreen({ farmer, stats, onItems, onStats, onToast, onOffline }: SolitaireProps) {
  const [game, setGame] = useState<Game | null>(() => savedGame(farmer));
  const [picked, setPicked] = useState<From | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const [asking, setAsking] = useState(false);
  const [slow, setSlow] = useState(false);
  // CASINO-19: a hint is for the game as it was when asked; any move makes it old.
  const [hint, setHint] = useState<{ game: Game; move: Move } | null>(null);
  const [looking, setLooking] = useState(false);
  /** The way to win the last hint came from: following it, or undoing, needs no new search. */
  const way = useRef<{ id: string; moves: Move[] } | null>(null);
  const alive = useRef(true);
  const claiming = useRef<string | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // CASINO-11: the cards under the finger. They follow it through two CSS variables on the felt, so a
  // drag doesn't redraw the table.
  const felt = useRef<HTMLDivElement>(null);
  const press = useRef<{ from: From; x: number; y: number; pointer: number; dragging: boolean } | null>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<{ from: From; back: boolean } | null>(null);
  const slide = useRef(0);
  useEffect(() => () => window.clearTimeout(slide.current), []);

  const table = useMemo(() => game && tableOf(game), [game]);
  const won = !!table && isWon(table);
  /** CASINO-18: the rest goes up by itself. */
  const finishing = !!table && isAllUp(table);
  const over = won || finishing;
  const tired = !!stats && stats.energy.current < C.solitaireEnergy;

  const keep = (next: Game) => {
    setGame(next);
    saveGame(farmer, next);
  };

  useEffect(() => {
    if (!game || !table || !finishing) return;
    const timer = window.setTimeout(
      () => {
        let t = table;
        const moves: Move[] = [];
        do {
          const step = nextUp(t);
          for (const m of step) t = play(t, m)!;
          moves.push(...step);
        } while (prefersCalm() && isAllUp(t));
        setPicked(null);
        setLine(null);
        keep({ ...game, moves: [...game.moves, ...moves] });
      },
      prefersCalm() ? 0 : FINISH_STEP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [game, table, finishing]);

  const gameNow = useRef(game);
  gameNow.current = game;
  const showHint = async () => {
    if (!game || !table || looking) return;
    setPicked(null);
    const made = game.moves.length;
    const known = way.current;
    let next = known?.id === game.id && JSON.stringify(known.moves.slice(0, made)) === JSON.stringify(game.moves) ? known.moves[made] : undefined;
    if (!next) {
      setLooking(true);
      setLine(null);
      const found = await findWay(table, () => !alive.current || gameNow.current !== game);
      if (!alive.current) return;
      setLooking(false);
      if (gameNow.current !== game) return; // they've moved on
      if (found) way.current = { id: game.id, moves: [...game.moves, ...found] };
      next = found?.[0];
    }
    if (!next) return setLine("I can't find a way to win from here. Undo a few moves and ask again.");
    setHint({ game, move: next });
    setLine(hintWords(table, next));
  };

  // CASINO-13: a win is claimed at once. The game is only forgotten once the server has answered, so
  // a claim that didn't get through is made again when the page next opens.
  const claim = useCallback(
    async (id: string) => {
      if (claiming.current === id) return;
      claiming.current = id;
      try {
        const answer = await winSolitaire({ gameId: id });
        saveGame(farmer, null);
        // Already over: the first claim was paid and its answer got lost, or another phone started a new game.
        const items = answer.kind === "ok" ? answer.result.items : await getInventory();
        onItems(items);
        if (answer.kind === "ok") onToast?.({ icon: itemIcon("gold"), text: `+${peachies(answer.result.goldWon)}` });
        if (!alive.current) return;
        setLine(answer.kind === "ok" ? `You won ${peachies(answer.result.goldWon)}.` : "This game was already finished.");
        setPaid(true);
      } catch {
        claiming.current = null;
        if (alive.current) onOffline();
      }
    },
    [farmer, onItems, onToast, onOffline],
  );
  const wonId = won && game ? game.id : null;
  useEffect(() => {
    if (wonId && !paid) void claim(wonId);
  }, [wonId, paid, claim]);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    let shownAt: number | null = null;
    const timer = window.setTimeout(() => {
      shownAt = performance.now();
      if (alive.current) setSlow(true);
    }, SLOW_DEAL_MS);
    const henLeaves = async () => {
      window.clearTimeout(timer);
      if (shownAt === null) return;
      await new Promise((r) => window.setTimeout(r, Math.max(0, shownAt! + HEN_STAYS_MS - performance.now())));
      if (alive.current) setSlow(false);
    };
    try {
      // CASINO-16: the cards first, so leaving while they're looked for costs nothing.
      const deck = await findDeck(randomBelow, () => !alive.current);
      if (!deck) return window.clearTimeout(timer);
      const answer = await startSolitaire();
      if (answer.kind === "ok") {
        const next: Game = { id: answer.result.gameId, deck, moves: [] };
        saveGame(farmer, next); // it's paid for, even if the page has closed
        onStats(answer.result.stats);
        await henLeaves();
        if (!alive.current) return;
        setGame(next);
        setPicked(null);
        setPaid(false);
        setLine(null);
      } else {
        await henLeaves();
        if (alive.current) setLine(LOLA.tired);
      }
      if (alive.current) setBusy(false);
    } catch {
      window.clearTimeout(timer);
      if (alive.current) onOffline();
    }
  };

  const startButton = (label: string) => (
    <button
      type="button"
      disabled={busy || tired}
      onClick={() => void start()}
      className="flex h-16 min-h-11 w-full flex-col items-center justify-center rounded-2xl bg-peach-600 px-6 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
    >
      <span className="text-xl">{busy ? "Dealing…" : label}</span>
      <span className="text-sm font-normal opacity-90">Free · {C.solitaireEnergy} energy</span>
    </button>
  );
  const says = (text: string | null) => (
    <p role="status" data-testid="solitaire-says" className="min-h-6 text-center font-semibold text-bark/80">
      {text ?? ""}
    </p>
  );

  if (!game || !table)
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-2xl bg-card p-4 text-center font-semibold shadow-sm">
          Build all four suits up from ace to king and win {peachies(C.solitaireWinGold)}.
        </p>
        {startButton("Deal")}
        {says(tired && !busy ? LOLA.tired : line)}
        {slow && <DealingPopup />}
      </div>
    );

  const move = (m: Move): boolean => {
    if (!play(table, m)) return false;
    keep({ ...game, moves: [...game.moves, m] });
    setPicked(null);
    setLine(null);
    return true;
  };

  /** CASINO-11: a tap on cards, or on a place that takes them. `from` is what the tap would pick up. */
  const tap = (from: From | null, to: To | null) => {
    if (over) return;
    if (picked) {
      // The same card again: up to its suit's pile, or put down.
      if (from && same(picked, from)) {
        if (!move({ from: picked, to: { at: "piles" } })) setPicked(null);
        return;
      }
      if (to && move({ from: picked, to })) return;
    }
    if (from && taken(table, from)) {
      setPicked(from);
      setLine(null);
    } else {
      setLine(picked ? "Those cards can't go there." : null);
      setPicked(null);
    }
  };

  const moveBy = (x: number, y: number) => {
    felt.current?.style.setProperty("--drag-x", `${x}px`);
    felt.current?.style.setProperty("--drag-y", `${y}px`);
  };
  const slideBack = (from: From) => {
    setDrag({ from, back: true });
    moveBy(0, 0);
    slide.current = window.setTimeout(() => setDrag(null), SLIDE_BACK_MS);
  };
  /** Where dropped cards go: of the places that take them, the one they cover most. */
  const dropAt = (from: From, card: Element): To | null => {
    const box = card.getBoundingClientRect();
    let best: { to: To; area: number } | null = null;
    for (const place of felt.current?.querySelectorAll("[data-drop]") ?? []) {
      const at = place.getAttribute("data-drop")!;
      const to: To = at === "piles" ? { at: "piles" } : { at: "column", column: Number(at) };
      const area = overlap(box, place.getBoundingClientRect());
      if (area > (best?.area ?? 0) && play(table, { from, to })) best = { to, area };
    }
    return best?.to ?? null;
  };
  /** The handlers and style that make a card, with those on top of it, follow a finger. */
  const draggable = (from: From) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      dragged.current = false;
      if (over || press.current || drag || !e.isPrimary || e.button !== 0) return;
      press.current = { from, x: e.clientX, y: e.clientY, pointer: e.pointerId, dragging: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || p.pointer !== e.pointerId) return;
      const x = e.clientX - p.x;
      const y = e.clientY - p.y;
      if (!p.dragging) {
        if (Math.hypot(x, y) < DRAG_FROM) return;
        p.dragging = true;
        dragged.current = true;
        setPicked(null);
        setLine(null);
        setDrag({ from: p.from, back: false });
      }
      moveBy(x, y);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || p.pointer !== e.pointerId) return;
      press.current = null;
      if (!p.dragging) return;
      window.setTimeout(() => (dragged.current = false), 0); // after this drag's own click, if it makes one
      const to = dropAt(p.from, e.currentTarget);
      if (to && move({ from: p.from, to })) setDrag(null);
      else slideBack(p.from);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || p.pointer !== e.pointerId) return;
      press.current = null;
      if (p.dragging) slideBack(p.from);
    },
  });
  /** A drag ends in a click on the card it started on; that one isn't a tap. */
  const unlessDragged = (act: () => void) => () => {
    if (dragged.current) dragged.current = false;
    else act();
  };
  const following = (on: boolean): CSSProperties =>
    on ? { transform: "translate(var(--drag-x, 0px), var(--drag-y, 0px))", transition: drag?.back ? `transform ${SLIDE_BACK_MS}ms ease-out` : "none", opacity: 1, zIndex: 20 } : {};
  const dragsColumn = (column: number, count: number) => drag?.from.at === "column" && drag.from.column === column && count <= drag.from.count;

  const pickedColumn = (column: number, count: number) => picked?.at === "column" && picked.column === column && count <= picked.count;
  const fan = table.waste.slice(-3);
  const hinted = hint?.game === game && !over ? hint.move : null;
  const hintFrom = hinted && hinted !== "draw" ? hinted.from : null;
  const hintTo = hinted && hinted !== "draw" ? hinted.to : null;
  const tapped = (on: boolean) => ({ "aria-pressed": on });

  return (
    <div className="flex flex-col gap-3">
      <div ref={felt} data-testid="felt" className="flex flex-col gap-3 rounded-2xl bg-[#3f6b46] p-2 shadow-sm">
        {/* CASINO-15: the piles on the left, the drawn cards, the deck in the right corner. The row
            being dragged from is drawn over the other. */}
        <div className={`grid grid-cols-7 gap-1 ${drag && drag.from.at !== "column" ? "relative z-10" : ""}`}>
          <div data-drop="piles" role="group" aria-label="Piles" className={`col-span-4 grid grid-cols-4 gap-1 rounded-md ${hintTo?.at === "piles" ? HINTED : ""}`}>
            {table.places.map((suit, place) => {
              const from: From | null = suit === null ? null : { at: "pile", suit };
              const on = !!from && !!picked && same(picked, from);
              const card = suit === null ? null : suit * 13 + table.piles[suit]! - 1;
              return (
                <span key={place} className="relative">
                  {/* What's under a card being dragged off its pile. */}
                  <span className="absolute inset-0">{card !== null && card % 13 > 0 ? <Face card={card - 1} picked={false} /> : <Space>A</Space>}</span>
                  <button
                    type="button"
                    aria-label={card === null ? `Empty pile ${place + 1}` : `${nameOf(card)}, on its pile`}
                    {...tapped(on)}
                    {...(from && draggable(from))}
                    onClick={unlessDragged(() => tap(from, { at: "piles" }))}
                    className="relative block w-full touch-none"
                    style={following(!!from && !!drag && same(drag.from, from))}
                  >
                    {card === null ? <span className={`block ${cardBox}`} /> : <Face card={card} picked={on} />}
                  </button>
                </span>
              );
            })}
          </div>
          <div role="group" aria-label="Drawn cards" className="relative col-span-2 h-[72px]">
            {fan.map((card, i) => {
              const last = i === fan.length - 1;
              const place = { right: `${(fan.length - 1 - i) * FAN_STEP}%` };
              return last ? (
                <button
                  key={card}
                  type="button"
                  aria-label={`${nameOf(card)}, drawn`}
                  {...tapped(picked?.at === "waste")}
                  {...draggable({ at: "waste" })}
                  onClick={unlessDragged(() => tap({ at: "waste" }, null))}
                  className="absolute top-0 w-[calc(50%-2px)] touch-none"
                  style={{ ...place, ...following(drag?.from.at === "waste") }}
                >
                  <Face card={card} picked={picked?.at === "waste"} hinted={hintFrom?.at === "waste"} />
                </button>
              ) : (
                <span key={card} role="img" aria-label={`${nameOf(card)}, under it`} className="absolute top-0 w-[calc(50%-2px)]" style={place}>
                  <Face card={card} picked={false} />
                </span>
              );
            })}
          </div>
          <button
            type="button"
            aria-label={table.stock.length ? `Deck, ${table.stock.length} left` : table.waste.length ? "Turn the deck over" : "Deck, empty"}
            disabled={over || !!drag || (!table.stock.length && !table.waste.length)}
            onClick={() => move("draw")}
            className={`rounded-md ${hinted === "draw" ? HINTED : ""}`}
          >
            {table.stock.length ? <Back /> : <Space>{table.waste.length ? "↻" : ""}</Space>}
          </button>
        </div>
        <ul aria-label="Columns" className="grid min-h-72 grid-cols-7 gap-1">
          {table.columns.map((c, column) => {
            const top = c.down.length * DOWN_STEP;
            return (
              <li key={column} aria-label={`Column ${column + 1}${c.down.length ? `, ${c.down.length} face down` : ""}`} data-drop={column} className={`relative ${drag?.from.at === "column" && drag.from.column === column ? "z-10" : ""}`} style={{ minHeight: top + Math.max(0, c.up.length - 1) * UP_STEP + CARD_HEIGHT }}>
                {c.down.map((_, i) => (
                  <span key={`down-${i}`} data-testid="face-down" className="absolute inset-x-0" style={{ top: i * DOWN_STEP }}>
                    <Back />
                  </span>
                ))}
                {c.down.length === 0 && c.up.length > 0 && (
                  <span className="absolute inset-x-0 top-0">
                    <Space />
                  </span>
                )}
                {c.up.length === 0 && (
                  <button type="button" aria-label={`Empty column ${column + 1}`} className={`block w-full rounded-md ${hintTo?.at === "column" && hintTo.column === column ? HINTED : ""}`} onClick={() => tap(null, { at: "column", column })}>
                    <Space />
                  </button>
                )}
                {c.up.map((card, i) => {
                  const count = c.up.length - i;
                  const on = !!pickedColumn(column, count);
                  return (
                    <button
                      key={card}
                      type="button"
                      aria-label={nameOf(card)}
                      {...tapped(on)}
                      {...draggable({ at: "column", column, count })}
                      onClick={unlessDragged(() => tap({ at: "column", column, count }, { at: "column", column }))}
                      className="absolute inset-x-0 touch-none"
                      style={{ top: top + i * UP_STEP, ...following(!!dragsColumn(column, count)) }}
                    >
                      <Face
                        card={card}
                        picked={on}
                        hinted={(hintFrom?.at === "column" && hintFrom.column === column && count <= hintFrom.count) || (count === 1 && hintTo?.at === "column" && hintTo.column === column)}
                      />
                    </button>
                  );
                })}
              </li>
            );
          })}
        </ul>
      </div>
      {says(finishing ? "Every card is face up. You've won!" : line)}
      {won ? (
        paid && startButton("Play again")
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={busy || finishing || !game.moves.length}
            onClick={() => {
              if (drag) return;
              keep({ ...game, moves: game.moves.slice(0, -1) });
              setPicked(null);
              setLine(null);
            }}
            className="h-14 rounded-2xl bg-peach-600 text-lg font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
          >
            Undo
          </button>
          <button
            type="button"
            disabled={busy || finishing || looking}
            onClick={() => !drag && void showHint()}
            className="h-14 rounded-2xl border-2 border-peach-600 bg-white text-lg font-semibold text-peach-600 disabled:border-stone-300 disabled:text-stone-600"
          >
            {looking ? "Looking…" : "Hint"}
          </button>
          <button
            type="button"
            disabled={busy || finishing || tired}
            onClick={() => setAsking(true)}
            className="h-14 rounded-2xl border-2 border-peach-600 bg-white text-lg font-semibold text-peach-600 disabled:border-stone-300 disabled:text-stone-600"
          >
            {busy ? "Dealing…" : "New game"}
          </button>
        </div>
      )}
      {tired && (!won || paid) && <p className="text-center text-sm font-semibold text-bark/80">A new game costs {C.solitaireEnergy} energy. Sleep at your farm to fill it up.</p>}
      {slow && <DealingPopup />}
      {asking && (
        <ConfirmDialog
          title="Start a new game?"
          text={`This one ends, and a new game costs ${C.solitaireEnergy} energy.`}
          confirmLabel="New game"
          cancelLabel="Keep playing"
          onConfirm={() => {
            setAsking(false);
            void start();
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  );
}
