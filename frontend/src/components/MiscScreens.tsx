import { balance } from "@shared/balance";
import { useEffect, useState } from "react";
import { PARCHMENT_PICTURE, diePicture } from "../icons";
import { readPhone, writePhone } from "../phoneStore";
import { randomBelow } from "../random";
import { playSound } from "../sound";
import ConfirmDialog from "./ConfirmDialog";
import LifeTable, { type Players, StartLifeSheet, lifeText, newTable, readTable, tableKey, underWay } from "./LifeTable";

// Dice and the Life Counter, docs/ux/misc.md. Both run on the phone: no server calls (MISC-1).

const M = balance.misc;
export const LIFE_KEY = "peachy-life";

/** How long a die tumbles (MISC-19). Claude's pick; the sound lands with it (make-sounds.py). */
export const ROLL_MS = 500;
const calm = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** MISC-31: the d2 is a coin, so its result says the side too. */
const COIN = ["Heads (1)", "Tails (2)"];
const landedOn = (r: Roll) => (r.sides === 2 ? COIN[r.value - 1] : r.value);

type Roll = { sides: number; value: number; n: number };

/** MISC-2, MISC-19, MISC-20: tap a die, it tumbles on the parchment and lands on its number. */
export function DiceScreen() {
  const [roll, setRoll] = useState<Roll | null>(null);
  const [landed, setLanded] = useState<Roll[]>([]); // the newest first
  const rolling = roll !== null && landed[0]?.n !== roll.n;
  const land = (r: Roll) => setLanded((before) => [r, ...before].slice(0, M.rollsShown));

  useEffect(() => {
    if (!roll || !rolling) return;
    const timer = setTimeout(() => land(roll), ROLL_MS);
    return () => clearTimeout(timer);
  }, [roll, rolling]);

  const tap = (sides: number) => {
    if (rolling) return;
    const next = { sides, value: randomBelow(sides) + 1, n: (roll?.n ?? 0) + 1 };
    void playSound("dice");
    setRoll(next);
    if (calm()) land(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative -mx-2 aspect-[1320/729]">
        <img src={PARCHMENT_PICTURE} alt="" decoding="sync" className="absolute inset-0 h-full w-full" />
        {/* A new key each roll, so the same die twice tumbles again. */}
        {roll && <img key={roll.n} data-testid="die" src={diePicture(roll.sides)} alt="" className={`absolute left-[36.5%] top-[23%] w-[23%] ${rolling ? "die-tumble" : ""}`} />}
        {/* Empty while it tumbles, so VoiceOver reads the result once. */}
        <div role="status" className="absolute inset-0 text-center font-rounded font-bold text-bark">
          {!roll && <p className="absolute inset-x-[20%] top-[34%] text-xl">Tap a die to roll it.</p>}
          {roll && !rolling && (
            <>
              <p className="absolute inset-x-[15%] top-[8%] text-xl leading-tight">You rolled a d{roll.sides}!</p>{" "}
              <p data-testid="roll-value" className={`die-number absolute left-[31.5%] top-[70.5%] flex h-[17%] w-[33%] items-center justify-center whitespace-nowrap leading-none tabular-nums ${roll.sides === 2 ? "text-2xl" : "text-4xl"}`}>
                {landedOn(roll)}
              </p>
            </>
          )}
        </div>
      </div>
      {/* Its one row is there from the start, and five times "d100: 100" fits in it, so the dice never move under a thumb. */}
      <div className="h-7">
        {landed.length > 0 && (
          <ol aria-label="Last rolls" className="flex justify-center gap-1 text-xs font-semibold tabular-nums text-bark">
            {landed.map((r) => (
              <li key={r.n} className="w-[19.4%] whitespace-nowrap rounded-full bg-peach-100 py-1.5 text-center">
                d{r.sides}: {r.value}
              </li>
            ))}
          </ol>
        )}
      </div>
      <ul aria-label="Dice" className="grid grid-cols-4 gap-2">
        {M.dice.map((sides) => (
          <li key={sides} className="flex">
            <button
              type="button"
              aria-label={`Roll a d${sides}`}
              aria-disabled={rolling}
              onClick={() => tap(sides)}
              className={`flex min-w-11 flex-1 flex-col items-center gap-1 rounded-2xl bg-card px-2 py-2.5 text-lg font-bold leading-tight text-bark shadow-sm ring-inset ${roll?.sides === sides ? "ring-3 ring-peach-600" : "ring-1 ring-peach-100"}`}
            >
              <img src={diePicture(sides)} alt="" width={52} height={52} />
              d{sides}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** MISC-3, MISC-4: one life total, kept on the phone until Reset. MISC-23, MISC-24: and the way to a table. */
export function LifeCounterScreen() {
  const [life, setLife] = useState(() => {
    const kept = readPhone<unknown>(LIFE_KEY);
    return Number.isInteger(kept) ? (kept as number) : M.lifeStart;
  });
  const [asking, setAsking] = useState(false);
  const [starting, setStarting] = useState<Players | null>(null);
  const [table, setTable] = useState<Players | null>(null);
  const open = (players: Players) => (underWay(readTable(players)) ? setTable(players) : setStarting(players));
  const change = (next: number) => {
    setLife(next);
    writePhone(LIFE_KEY, next);
  };
  const round = "h-24 min-w-11 flex-1 rounded-2xl bg-peach-600 text-5xl font-bold text-white shadow-sm active:bg-peach-500";
  return (
    <div className="flex flex-col gap-3">
      <div role="status" className="flex min-h-52 flex-col items-center justify-center rounded-2xl bg-card p-4 text-center shadow-sm">
        <p className="font-semibold text-bark/80">Life</p>
        <p data-testid="life" className="font-rounded text-9xl font-bold leading-tight text-peach-600 tabular-nums">
          {lifeText(life)}
        </p>
      </div>
      <div className="flex gap-3">
        <button type="button" aria-label="Lose 1 life" onClick={() => change(life - 1)} className={round}>
          −
        </button>
        <button type="button" aria-label="Gain 1 life" onClick={() => change(life + 1)} className={round}>
          +
        </button>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {M.lifeSteps.map((by) => (
          <button
            key={by}
            type="button"
            aria-label={`${by < 0 ? "Lose" : "Gain"} ${Math.abs(by)} life`}
            onClick={() => change(life + by)}
            className="min-h-14 rounded-2xl bg-peach-100 text-xl font-bold tabular-nums text-bark shadow-sm active:bg-peach-600 active:text-white"
          >
            {by < 0 ? lifeText(by) : `+${by}`}
          </button>
        ))}
      </div>
      <div className="flex gap-3">
        {([2, 4] as const).map((players) => (
          <button
            key={players}
            type="button"
            onClick={() => open(players)}
            className="min-h-14 flex-1 rounded-2xl bg-peach-600 text-lg font-semibold text-white shadow-sm active:bg-peach-500"
          >
            {players} players
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={life === M.lifeStart}
        onClick={() => setAsking(true)}
        className="min-h-11 w-full rounded-2xl border-2 border-peach-600 bg-white px-6 font-semibold text-peach-600 disabled:border-stone-300 disabled:text-stone-600"
      >
        Reset
      </button>
      {asking && (
        <ConfirmDialog
          title="Reset your life?"
          text={`It goes back to ${M.lifeStart}.`}
          confirmLabel="Reset"
          cancelLabel="Keep playing"
          onConfirm={() => {
            setAsking(false);
            change(M.lifeStart);
          }}
          onCancel={() => setAsking(false)}
        />
      )}
      {starting && (
        <StartLifeSheet
          title={`${starting} players`}
          text="How much life does everyone start with?"
          first={M.tableLifeStart[starting]}
          go="Start"
          onPick={(start) => {
            writePhone(tableKey(starting), newTable(starting, start));
            setTable(starting);
            setStarting(null);
          }}
          onCancel={() => setStarting(null)}
        />
      )}
      {table && <LifeTable players={table} onExit={() => setTable(null)} />}
    </div>
  );
}
