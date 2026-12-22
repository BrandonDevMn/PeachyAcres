import { balance } from "@shared/balance";
import type { InventoryItem } from "@shared/items";
import type { PlayerStats } from "@shared/types";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { getInventory, startSolitaire, winSolitaire } from "../api";
import { LOLA } from "../casino";
import { itemIcon } from "../icons";
import { randomBelow } from "../random";
import { type CardNo, type From, type Game, type Move, PILE_SUITS, type To, cardOf, isWon, play, saveGame, savedGame, shuffled, suitOf, tableOf, taken } from "../solitaire";
import { RANK_NAME, SUIT, SUIT_NAME } from "./cards";
import ConfirmDialog from "./ConfirmDialog";
import type { Toast } from "./Toasts";

// Solitaire at The Lucky Peach, docs/design/casino.md (CASINO-9 to CASINO-14). Only a new game and a
// win call the server; every move is played here (src/solitaire.ts).

const C = balance.casino;
/** How much of a card shows under the next one, in points (CASINO-14). */
const UP_STEP = 28;
const DOWN_STEP = 10;
const CARD_HEIGHT = 72;

const nameOf = (c: CardNo) => `${RANK_NAME[cardOf(c).rank]} of ${SUIT_NAME[cardOf(c).suit]}`;
const same = (a: From | null, b: From) => JSON.stringify(a) === JSON.stringify(b);

const cardBox = "h-[72px] w-full rounded-md";

function Face({ card, picked }: { card: CardNo; picked: boolean }) {
  const { rank, suit } = cardOf(card);
  return (
    <span
      aria-hidden="true"
      className={`relative block ${cardBox} bg-white shadow-sm ${picked ? "ring-3 ring-amber-400" : "ring-1 ring-bark/25"} ${suitOf(card) % 2 ? "text-red-700" : "text-bark"}`}
    >
      <span className="absolute left-1 top-1 flex items-center gap-0.5 text-lg font-bold leading-none tracking-tighter">
        {rank}
        <span className="text-base leading-none">{SUIT[suit]}</span>
      </span>
      <span className="absolute bottom-1 right-1 text-3xl leading-none">{SUIT[suit]}</span>
    </span>
  );
}

const Back = () => (
  <span aria-hidden="true" className={`flex ${cardBox} items-center justify-center border-2 border-card bg-peach-600 text-lg text-card shadow-sm`}>
    ✿
  </span>
);

const Space = ({ children }: { children?: ReactNode }) => (
  <span aria-hidden="true" className={`flex ${cardBox} items-center justify-center border-2 border-dashed border-card/50 text-2xl text-card/70`}>
    {children}
  </span>
);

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
  const alive = useRef(true);
  const claiming = useRef<string | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const table = game && tableOf(game);
  const won = !!table && isWon(table);
  const tired = !!stats && stats.energy.current < C.solitaireEnergy;

  const keep = (next: Game) => {
    setGame(next);
    saveGame(farmer, next);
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
        if (answer.kind === "ok") onToast?.({ icon: itemIcon("gold"), text: `+${answer.result.goldWon} Gold` });
        if (!alive.current) return;
        setLine(answer.kind === "ok" ? `You won ${answer.result.goldWon} Gold.` : "This game was already finished.");
        setPaid(true);
      } catch {
        claiming.current = null;
        if (alive.current) onOffline();
      }
    },
    [farmer, onItems, onToast, onOffline],
  );
  const wonId = won ? game.id : null;
  useEffect(() => {
    if (wonId && !paid) void claim(wonId);
  }, [wonId, paid, claim]);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await startSolitaire();
      if (answer.kind === "ok") {
        const next: Game = { id: answer.result.gameId, deck: shuffled(randomBelow), moves: [] };
        saveGame(farmer, next); // it's paid for, even if the page has closed
        onStats(answer.result.stats);
        if (!alive.current) return;
        setGame(next);
        setPicked(null);
        setPaid(false);
        setLine(null);
      } else if (alive.current) setLine(LOLA.tired);
      if (alive.current) setBusy(false);
    } catch {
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
          Build all four suits up from ace to king and win {C.solitaireWinGold} Gold.
        </p>
        {startButton("Deal")}
        {says(tired && !busy ? LOLA.tired : line)}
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
    if (won) return;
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

  const pickedColumn = (column: number, count: number) => picked?.at === "column" && picked.column === column && count <= picked.count;
  const drawn = table.waste.at(-1);
  const tapped = (on: boolean) => ({ "aria-pressed": on });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-2xl bg-[#3f6b46] p-2 shadow-sm">
        <div className="grid grid-cols-7 gap-1">
          <button
            type="button"
            aria-label={table.stock.length ? `Deck, ${table.stock.length} left` : table.waste.length ? "Turn the deck over" : "Deck, empty"}
            disabled={won || (!table.stock.length && !table.waste.length)}
            onClick={() => move("draw")}
          >
            {table.stock.length ? <Back /> : <Space>{table.waste.length ? "↻" : ""}</Space>}
          </button>
          {drawn === undefined ? (
            <Space />
          ) : (
            <button type="button" aria-label={`${nameOf(drawn)}, drawn`} {...tapped(picked?.at === "waste")} onClick={() => tap({ at: "waste" }, null)}>
              <Face card={drawn} picked={picked?.at === "waste"} />
            </button>
          )}
          <span />
          {table.piles.map((count, suit) => {
            const on = picked?.at === "pile" && picked.suit === suit;
            const name = SUIT_NAME[PILE_SUITS[suit]!];
            return (
              <button
                key={suit}
                type="button"
                aria-label={count ? `${nameOf(suit * 13 + count - 1)}, on its pile` : `Empty ${name} pile`}
                {...tapped(on)}
                onClick={() => tap(count ? { at: "pile", suit } : null, { at: "piles" })}
              >
                {count ? <Face card={suit * 13 + count - 1} picked={on} /> : <Space>{SUIT[PILE_SUITS[suit]!]}</Space>}
              </button>
            );
          })}
        </div>
        <ul aria-label="Columns" className="grid min-h-72 grid-cols-7 items-start gap-1">
          {table.columns.map((c, column) => {
            const top = c.down.length * DOWN_STEP;
            return (
              <li key={column} aria-label={`Column ${column + 1}${c.down.length ? `, ${c.down.length} face down` : ""}`} className="relative" style={{ height: top + Math.max(0, c.up.length - 1) * UP_STEP + CARD_HEIGHT }}>
                {c.down.map((_, i) => (
                  <span key={`down-${i}`} data-testid="face-down" className="absolute inset-x-0" style={{ top: i * DOWN_STEP }}>
                    <Back />
                  </span>
                ))}
                {c.up.length === 0 && (
                  <button type="button" aria-label={`Empty column ${column + 1}`} className="block w-full" onClick={() => tap(null, { at: "column", column })}>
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
                      onClick={() => tap({ at: "column", column, count }, { at: "column", column })}
                      className="absolute inset-x-0"
                      style={{ top: top + i * UP_STEP }}
                    >
                      <Face card={card} picked={on} />
                    </button>
                  );
                })}
              </li>
            );
          })}
        </ul>
      </div>
      {says(line)}
      {won ? (
        paid && startButton("Play again")
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy || !game.moves.length}
            onClick={() => {
              keep({ ...game, moves: game.moves.slice(0, -1) });
              setPicked(null);
              setLine(null);
            }}
            className="h-14 rounded-2xl bg-peach-600 text-xl font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
          >
            Undo
          </button>
          <button
            type="button"
            disabled={busy || tired}
            onClick={() => setAsking(true)}
            className="h-14 rounded-2xl border-2 border-peach-600 bg-white text-xl font-semibold text-peach-600 disabled:border-stone-300 disabled:text-stone-600"
          >
            {busy ? "Dealing…" : "New game"}
          </button>
        </div>
      )}
      {tired && (!won || paid) && <p className="text-center text-sm font-semibold text-bark/80">A new game costs {C.solitaireEnergy} energy. Sleep at your farm to fill it up.</p>}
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
