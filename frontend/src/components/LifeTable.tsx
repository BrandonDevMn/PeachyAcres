import { balance } from "@shared/balance";
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { InHost, useHost } from "../frame";
import { readPhone, writePhone } from "../phoneStore";
import Sheet from "./Sheet";

// The Life Counter's full-screen table for two or four players around one phone, docs/ux/misc.md MISC-23 to MISC-28.

const M = balance.misc;
export type Players = keyof typeof M.tableLifeStart;
export type Table = { start: number; lives: number[] };

export const tableKey = (players: Players) => `peachy-life-${players}`;
export const lifeText = (life: number) => (life < 0 ? `−${-life}` : `${life}`);
export const newTable = (players: Players, start: number): Table => ({ start, lives: Array.from({ length: players }, () => start) });

/** The game kept on this phone, or null if there's none or it's broken. */
export function readTable(players: Players): Table | null {
  const kept = readPhone<Partial<Table>>(tableKey(players));
  const { start, lives } = kept ?? {};
  return Number.isInteger(start) && Array.isArray(lives) && lives.length === players && lives.every(Number.isInteger) ? { start: start!, lives } : null;
}

/** MISC-24: a game nobody has lost or gained life in isn't under way. */
export const underWay = (table: Table | null) => table !== null && table.lives.some((l) => l !== table.start);

/** MISC-24, MISC-27: what everyone starts at. */
export function StartLifeSheet({ title, text, first, go, onPick, onCancel }: { title: string; text: string; first: number; go: string; onPick: (start: number) => void; onCancel: () => void }) {
  const [start, setStart] = useState(first);
  const picked = useRef(false);
  return (
    <Sheet labelledBy="start-life-title" onClosed={() => (picked.current ? onPick(start) : onCancel())}>
      {(close) => (
        <>
          <h2 id="start-life-title" className="text-xl font-bold text-peach-600">
            {title}
          </h2>
          <p className="mt-3">{text}</p>
          <div role="group" aria-label="Starting life" className="mt-4 grid grid-cols-4 gap-2">
            {M.tableLifeChoices.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={n === start}
                onClick={() => setStart(n)}
                className={`min-h-14 rounded-2xl text-2xl font-bold tabular-nums ring-inset ${n === start ? "bg-peach-100 ring-3 ring-peach-600" : "bg-card ring-1 ring-peach-100"}`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                picked.current = true;
                close();
              }}
              className="min-h-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500"
            >
              {go}
            </button>
            <button type="button" onClick={close} className="min-h-11 w-full rounded-xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600">
              Cancel
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}

/** Which way each panel is turned to face its player, in reading order, and its color. */
const SEATS: Record<Players, { turn: 0 | 90 | 180 | -90; color: string }[]> = {
  2: [
    { turn: 180, color: "bg-orchard" },
    { turn: 0, color: "bg-peach-600" },
  ],
  4: [
    { turn: 90, color: "bg-gold" },
    { turn: -90, color: "bg-peach-600" },
    { turn: 90, color: "bg-orchard" },
    { turn: -90, color: "bg-energy" },
  ],
};

export default function LifeTable({ players, onExit }: { players: Players; onExit: () => void }) {
  const [table, setTable] = useState(() => readTable(players) ?? newTable(players, M.tableLifeStart[players]));
  const [asking, setAsking] = useState(false);
  const exit = useRef<HTMLButtonElement>(null);
  const host = useHost(true); // LAYOUT-6

  useEffect(() => writePhone(tableKey(players), table), [players, table]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    exit.current?.focus({ preventScroll: true });
    return () => before?.focus({ preventScroll: true });
  }, []);

  // Escape exits, but with the Reset pop-up open it only closes that (DS-10).
  useEffect(() => {
    if (asking) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onExit();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asking, onExit]);

  // From the last total, not the drawn one: two players can tap in the same moment.
  const change = (seat: number, by: number) => setTable((t) => ({ ...t, lives: t.lives.map((l, i) => (i === seat ? l + by : l)) }));

  const middle = "min-h-11 min-w-20 rounded-full px-4 font-semibold";
  return createPortal(
    <InHost.Provider value="tall">
    // As high as a pop-up and drawn before it, so Reset's pop-up is on top.
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Life Counter, ${players} players`}
      className="fixed inset-0 z-40 mx-auto max-w-[var(--strip,440px)] bg-bark px-1.5 pt-[calc(var(--safe-top,env(safe-area-inset-top))+0.375rem)] pb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+0.375rem)]"
    >
      <div className={`relative grid h-full grid-rows-2 gap-2 ${players === 4 ? "grid-cols-2" : ""}`}>
        {SEATS[players].map(({ turn, color }, i) => (
          <Panel key={i} name={`Player ${i + 1}`} life={table.lives[i]!} turn={turn} color={color} onChange={(by) => change(i, by)} />
        ))}
        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 gap-1.5 rounded-full bg-bark p-1.5">
          <button ref={exit} type="button" onClick={onExit} className={`${middle} bg-card text-bark active:bg-peach-100`}>
            Exit
          </button>
          <button type="button" aria-label="Reset the table" onClick={() => setAsking(true)} className={`${middle} bg-card text-bark active:bg-peach-100`}>
            Reset
          </button>
        </div>
      </div>
      {asking && (
        <StartLifeSheet
          title="Start a new game?"
          text="Everyone goes back to this much life."
          first={table.start}
          go="Reset everyone"
          onPick={(start) => {
            setTable(newTable(players, start));
            setAsking(false);
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
    </InHost.Provider>,
    host,
  );
}

/** MISC-25, MISC-26, MISC-32: one player's total. What's in it is as wide as the panel is for its player, then turned. */
function Panel({ name, life, turn, color, onChange }: { name: string; life: number; turn: number; color: string; onChange: (by: number) => void }) {
  const sideways = turn === 90 || turn === -90;
  const facing: CSSProperties = {
    width: sideways ? "100cqh" : "100cqw",
    height: sideways ? "100cqw" : "100cqh",
    transform: `translate(-50%, -50%) rotate(${turn}deg)`,
  };
  return (
    <div role="group" aria-label={name} className={`relative overflow-hidden rounded-3xl text-white [container-type:size] ${color}`}>
      <div data-testid="facing" style={facing} className="absolute left-1/2 top-1/2 flex [container-type:size]">
        <Half label={`${name}: lose 1 life`} sign="−" onTap={() => onChange(-1)} className="justify-start" />
        <Half label={`${name}: gain 1 life`} sign="+" onTap={() => onChange(1)} className="justify-end" />
        <p role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center font-rounded font-bold leading-none tabular-nums text-[length:min(60cqh,30cqw)]">
          {/* MISC-32: placed apart from the number, so that stays in the middle of its panel. */}
          <span className="relative">
            {lifeText(life)}
            <span aria-hidden data-testid="underline" className="absolute inset-x-[0.04em] top-full h-[0.07em] rounded-full bg-white" />
          </span>
        </p>
      </div>
    </div>
  );
}

/**
 * Counts as the finger lands: iOS sends no click for two fingers down at once, so two players tapping together would lose
 * one. The click that follows a finger is skipped; a click by itself (a keyboard, VoiceOver) counts.
 */
function Half({ label, sign, onTap, className }: { label: string; sign: string; onTap: () => void; className: string }) {
  const counted = useRef(false);
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    counted.current = true;
    onTap();
  };
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={down}
      onClick={(e) => {
        if (e.detail === 0 || !counted.current) onTap();
        counted.current = false;
      }}
      className={`flex h-full flex-1 touch-manipulation items-center px-[7cqw] text-4xl font-bold active:bg-black/10 ${className}`}
    >
      {sign}
    </button>
  );
}
