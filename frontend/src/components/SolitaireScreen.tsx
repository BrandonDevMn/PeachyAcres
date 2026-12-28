import { scaleOf } from "../frame";
import type { InventoryItem } from "@shared/items";
import { peachies } from "@shared/money";
import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { OfflineModeError, winSolitaire } from "../api";
import { SOLITAIRE_PICTURES } from "../icons";
import { calm } from "../motion";
import { randomBelow } from "../random";
import { type CardNo, type From, type Game, type Move, type Table, type To, cardOf, isAllUp, isWon, nextUp, play, saveGame, savedGame, tableOf, taken } from "../solitaire";
import { findDeck, findWay } from "../solitaireDeal";
import { RANK_NAME, SUIT_NAME } from "./cards";
import ConfirmDialog from "./ConfirmDialog";
import DealingPopup from "./DealingPopup";
import { CARD_SHAPE, CardBack, CardFront } from "./PlayingCard";

// Solitaire, docs/ux/solitaire.md (SOLI). Every move is played here (src/solitaire.ts); the server hears only of a win (SOLI-1).

/** SOLI-3: how much of a card shows under the next one, in points: with room, and at the least on all but the smallest phones. */
const UP_STEP = 28;
export const LEAST_STEP = 24;
const DOWN_STEP = 10;
const LEAST_DOWN_STEP = 4;

/** SOLI-3: the strips of a column with this many cards face down and up, so that it fits in `room` points with cards `height` tall. */
export function stepsFor(down: number, up: number, room: number, height: number): { down: number; up: number } {
  const upStep = (downStep: number) => (up > 1 ? (room - height - down * downStep) / (up - 1) : UP_STEP);
  const roomy = upStep(DOWN_STEP);
  if (roomy >= LEAST_STEP) return { down: DOWN_STEP, up: Math.min(UP_STEP, roomy) };
  return { down: LEAST_DOWN_STEP, up: Math.max(1, Math.min(LEAST_STEP, upStep(LEAST_DOWN_STEP))) };
}

const nameOf = (c: CardNo) => `${RANK_NAME[cardOf(c).rank]} of ${SUIT_NAME[cardOf(c).suit]}`;
const same = (a: From | null, b: From) => JSON.stringify(a) === JSON.stringify(b);

/** Between two cards side by side, in points. */
const GAP = 3;
/** How far left each drawn card sits from the one on top of it, in % of the two columns they share. */
const FAN_STEP = 25;
/** SOLI-15: around the cards a hint moves and the place they go. */
const HINTED = "ring-3 ring-sky-400";

const Face = ({ card, picked, hinted = false }: { card: CardNo; picked: boolean; hinted?: boolean }) => <CardFront card={cardOf(card)} ring={picked ? "ring-3 ring-amber-400" : hinted ? HINTED : ""} />;

const Space = ({ children }: { children?: ReactNode }) => (
  <span aria-hidden="true" className="flex aspect-[5/7] w-full items-center justify-center rounded-lg border-2 border-dashed border-card/50 bg-[#0b4118] text-2xl text-card/70">
    {children}
  </span>
);

/** How far a finger moves before a press becomes a drag, in points. */
const DRAG_FROM = 8;
/** How long a wrong drop takes to slide back. */
export const SLIDE_BACK_MS = 180;

/** SOLI-14: between two cards going up by themselves. */
export const FINISH_STEP_MS = 70;

/** A deal longer than this shows the hen (SOLI-13), who then stays long enough to be seen. */
export const SLOW_DEAL_MS = 400;
export const HEN_STAYS_MS = 700;

type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
/** How much two boxes overlap. */
export const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/** SOLI-15: a hint in words. */
export function hintWords(t: Table, move: Move): string {
  if (move === "draw") return t.stock.length ? "Turn a card from the deck." : "Turn the deck over.";
  const card = nameOf(taken(t, move.from)![0]!);
  if (move.to.at === "piles") return `Move the ${card} to its pile.`;
  const on = t.columns[move.to.column]!.up.at(-1);
  return on === undefined ? `Move the ${card} to the empty column.` : `Move the ${card} onto the ${nameOf(on)}.`;
}

/** SOLI-5: a picture over a word, like the dice (MISC-2). */
function PictureButton({ picture, children, disabled, onClick }: { picture: string; children: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group flex h-16 min-w-11 flex-col items-center justify-center rounded-2xl bg-card font-bold leading-tight text-bark shadow-sm ring-1 ring-inset ring-peach-100 active:bg-peach-100 disabled:text-stone-600"
    >
      <img src={picture} alt="" width={32} height={32} className="group-disabled:opacity-40 group-disabled:grayscale" />
      {children}
    </button>
  );
}

/** SOLI-18: what a win that couldn't be paid says. */
export const NOT_PAID = { offline: "No connection, so no Peachies this time.", refused: "The farm couldn't pay this one." };

/** `farmer`: whose game it is. Each farmer's waits apart (SOLI-10). `onItems`: the Bag after a win. */
export default function SolitaireScreen({ farmer, onItems }: { farmer: string; onItems: (items: InventoryItem[]) => void }) {
  const [game, setGame] = useState<Game | null>(() => savedGame(farmer));
  const [picked, setPicked] = useState<From | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [slow, setSlow] = useState(false);
  /** SOLI-6: what the win paid, or why not. */
  const [prize, setPrize] = useState<string | null>(null);
  // SOLI-15: a hint is for the game as it was when asked; any move makes it old.
  const [hint, setHint] = useState<{ game: Game; move: Move } | null>(null);
  const [looking, setLooking] = useState(false);
  /** The way to win the last hint came from: following it, or undoing, needs no new search. */
  const way = useRef<{ id: string; moves: Move[] } | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // SOLI-9: the cards under the finger. They follow it through two CSS variables on the felt, so a
  // drag doesn't redraw the table.
  const felt = useRef<HTMLDivElement>(null);
  const press = useRef<{ from: From; x: number; y: number; pointer: number; dragging: boolean } | null>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<{ from: From; back: boolean } | null>(null);
  const slide = useRef(0);
  useEffect(() => () => window.clearTimeout(slide.current), []);

  const table = useMemo(() => game && tableOf(game), [game]);
  const won = !!table && isWon(table);
  /** SOLI-14: the rest goes up by itself. */
  const finishing = !!table && isAllUp(table);
  const over = won || finishing;

  // SOLI-3: the room the columns have. Before it's known (and where nothing is laid out) they take all they like.
  const columns = useRef<HTMLUListElement>(null);
  const [room, setRoom] = useState({ height: Infinity, card: 72 });
  const shown = !!game;
  useLayoutEffect(() => {
    const list = columns.current;
    if (!list) return;
    const measure = () => setRoom(list.clientHeight ? { height: list.clientHeight, card: ((list.clientWidth - 6 * GAP) / 7) * CARD_SHAPE } : { height: Infinity, card: 72 });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(list);
    return () => watch.disconnect();
  }, [shown]);

  const keep = (next: Game) => {
    setGame(next);
    saveGame(farmer, next);
    if (isWon(tableOf(next)!)) void collect(next.id);
  };

  // SOLI-17, SOLI-18: only the move that wins asks, so a game that was already won when the page opened pays nothing.
  const collect = async (gameId: string) => {
    let says: string;
    try {
      const { goldWon, items } = await winSolitaire(gameId);
      onItems(items);
      says = `+${peachies(goldWon)}.`;
    } catch (e) {
      // `fetch` throws a TypeError when it can't reach the server.
      says = e instanceof TypeError || e instanceof OfflineModeError ? NOT_PAID.offline : NOT_PAID.refused;
    }
    if (alive.current && gameNow.current?.id === gameId) setPrize(says);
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
        } while (calm() && isAllUp(t));
        setPicked(null);
        setLine(null);
        keep({ ...game, moves: [...game.moves, ...moves] });
      },
      calm() ? 0 : FINISH_STEP_MS,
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
    // SOLI-12: only a game that can be won is dealt.
    const deck = await findDeck(randomBelow, () => !alive.current);
    if (deck) await henLeaves();
    else window.clearTimeout(timer);
    if (!deck || !alive.current) return;
    keep({ id: crypto.randomUUID(), deck, moves: [] });
    setPrize(null);
    setPicked(null);
    setLine(null);
    setBusy(false);
  };

  const startButton = (label: string) => (
    <button type="button" disabled={busy} onClick={start} className="h-16 min-h-11 w-full shrink-0 rounded-2xl bg-peach-600 px-6 text-xl font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600">
      {busy ? "Dealing…" : label}
    </button>
  );
  const says = (text: string | null) => (
    <p role="status" data-testid="solitaire-says" className="min-h-6 shrink-0 text-center font-semibold text-bark/80">
      {text ?? ""}
    </p>
  );

  /** SOLI-3, SOLI-4: the felt runs from edge to edge and takes the room there is; the lantern and the cat are painted on the felt. */
  const cardTable = (inside: ReactNode) => (
    <div ref={felt} data-testid="felt" className="card-table relative -mx-3 flex min-h-0 flex-1 flex-col">
      <img src={SOLITAIRE_PICTURES.lantern} alt="" draggable={false} className="pointer-events-none absolute bottom-2 left-2 w-[27%]" />
      <img src={SOLITAIRE_PICTURES.cat} alt="" draggable={false} className="pointer-events-none absolute bottom-2 right-2 w-[33%]" />
      <div className="relative flex min-h-0 flex-1 flex-col gap-2.5 px-1.5 pb-2 pt-3">{inside}</div>
    </div>
  );

  if (!game || !table)
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {cardTable(<p className="m-auto max-w-64 pb-20 text-center text-xl font-bold text-card">Build all four suits up, from ace to king.</p>)}
        {says(null)}
        {startButton("Deal")}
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

  /** SOLI-9: a tap on cards, or on a place that takes them. `from` is what the tap would pick up. */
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
  /** SOLI-20: the cards under a finger; ones sliding back don't hold anything up. */
  const held = !!drag && !drag.back;
  const settle = () => {
    window.clearTimeout(slide.current);
    if (drag?.back) setDrag(null);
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
      if (over || press.current || held || !e.isPrimary || e.button !== 0) return;
      settle();
      press.current = { from, x: e.clientX, y: e.clientY, pointer: e.pointerId, dragging: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || p.pointer !== e.pointerId) return;
      const scale = scaleOf(e.currentTarget);
      const x = (e.clientX - p.x) / scale;
      const y = (e.clientY - p.y) / scale;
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
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {cardTable(
        <>
        {/* SOLI-11: the piles on the left, the drawn cards, the deck in the right corner. The row
            being dragged from is drawn over the other. */}
        <div className={`grid grid-cols-7 gap-[3px] ${drag && drag.from.at !== "column" ? "relative z-10" : ""}`}>
          <div data-drop="piles" role="group" aria-label="Piles" className={`col-span-4 grid grid-cols-4 gap-[3px] rounded-lg ${hintTo?.at === "piles" ? HINTED : ""}`}>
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
                    {card === null ? <span className="block aspect-[5/7] w-full" /> : <Face card={card} picked={on} />}
                  </button>
                </span>
              );
            })}
          </div>
          <div role="group" aria-label="Drawn cards" className="relative col-span-2">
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
                  className="absolute top-0 w-[calc(50%-1.5px)] touch-none"
                  style={{ ...place, ...following(drag?.from.at === "waste") }}
                >
                  <Face card={card} picked={picked?.at === "waste"} hinted={hintFrom?.at === "waste"} />
                </button>
              ) : (
                <span key={card} role="img" aria-label={`${nameOf(card)}, under it`} className="absolute top-0 w-[calc(50%-1.5px)]" style={place}>
                  <Face card={card} picked={false} />
                </span>
              );
            })}
          </div>
          <button
            type="button"
            aria-label={table.stock.length ? `Deck, ${table.stock.length} left` : table.waste.length ? "Turn the deck over" : "Deck, empty"}
            disabled={over || held || (!table.stock.length && !table.waste.length)}
            onClick={() => {
              settle();
              move("draw");
            }}
            className={`rounded-lg ${hinted === "draw" ? HINTED : ""}`}
          >
            {table.stock.length ? <CardBack /> : <Space>{table.waste.length ? "↻" : ""}</Space>}
          </button>
        </div>
        <ul ref={columns} aria-label="Columns" className="grid min-h-0 flex-1 grid-cols-7 gap-[3px]">
          {table.columns.map((c, column) => {
            const step = stepsFor(c.down.length, c.up.length, room.height, room.card);
            const top = c.down.length * step.down;
            return (
              <li key={column} aria-label={`Column ${column + 1}${c.down.length ? `, ${c.down.length} face down` : ""}`} data-drop={column} className={`relative ${drag?.from.at === "column" && drag.from.column === column ? "z-10" : ""}`}>
                {c.down.map((_, i) => (
                  <span key={`down-${i}`} data-testid="face-down" className="absolute inset-x-0" style={{ top: i * step.down }}>
                    <CardBack />
                  </span>
                ))}
                {c.down.length === 0 && c.up.length > 0 && (
                  <span className="absolute inset-x-0 top-0">
                    <Space />
                  </span>
                )}
                {c.up.length === 0 && (
                  <button type="button" aria-label={`Empty column ${column + 1}`} className={`block w-full rounded-lg ${hintTo?.at === "column" && hintTo.column === column ? HINTED : ""}`} onClick={() => tap(null, { at: "column", column })}>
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
                      style={{ top: top + i * step.up, ...following(!!dragsColumn(column, count)) }}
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
        </>,
      )}
      {says(won ? `You won!${prize ? ` ${prize}` : ""}` : finishing ? "Every card is face up. You've won!" : line)}
      {won ? (
        startButton("Play again")
      ) : (
        <div className="grid shrink-0 grid-cols-3 gap-2">
          <PictureButton
            picture={SOLITAIRE_PICTURES.undo}
            disabled={busy || finishing || !game.moves.length}
            onClick={() => {
              if (held) return;
              settle();
              keep({ ...game, moves: game.moves.slice(0, -1) });
              setPicked(null);
              setLine(null);
            }}
          >
            Undo
          </PictureButton>
          <PictureButton picture={SOLITAIRE_PICTURES.hint} disabled={busy || finishing || looking} onClick={() => !held && void showHint()}>
            {looking ? "Looking…" : "Hint"}
          </PictureButton>
          {/* SOLI-5: a game nobody has touched is no loss. */}
          <PictureButton picture={SOLITAIRE_PICTURES.newGame} disabled={busy || finishing} onClick={() => !held && (game.moves.length ? setAsking(true) : void start())}>
            {busy ? "Dealing…" : "New game"}
          </PictureButton>
        </div>
      )}
      {slow && <DealingPopup />}
      {asking && (
        <ConfirmDialog
          title="Start a new game?"
          text="This one ends."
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
