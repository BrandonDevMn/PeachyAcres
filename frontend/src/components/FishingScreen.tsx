import { useEffect, useRef, useState } from "react";
import type { CastResponse, PlayerStats } from "@shared/types";
import { castLine, getInventory } from "../api";
import { gameIcon, itemIcon, sceneSrc } from "../icons";

// The Trout pond, docs/specs/020-fishing.md rules 3 to 5 and 8. The server rolls and keeps the
// energy and the trout; this screen shows the pond, the dice and what came of the cast.

/** Energy one cast costs (the server decides; this only greys out the button early). */
export const CAST_ENERGY = 10;
/** How long the dice tumble before the result shows (rule 4.5). */
export const TUMBLE_MS = 1000;
/** With Reduce Motion: no tumble, just a short pause and a fade (rule 8). */
export const CALM_MS = 300;

export const TOO_TIRED = "Too tired to fish. You need 10 energy.";
export const NO_POLE = "You need a fishing pole.";

const prefersCalm = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export default function FishingScreen({
  stats,
  onStats,
  onRefresh,
  onOffline,
}: {
  stats: PlayerStats | undefined;
  /** New energy and health after a cast (the top bar shows them). */
  onStats: (stats: PlayerStats) => void;
  /** Re-read the character after the server refused, so the top bar matches it. */
  onRefresh: () => void;
  onOffline: () => void;
}) {
  const [hasPole, setHasPole] = useState<boolean | null>(null);
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<CastResponse | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const alive = useRef(true);

  const checkPole = () =>
    getInventory()
      .then((items) => alive.current && setHasPole(items.some((i) => i.itemId === "fishing-pole" && i.quantity >= 1)))
      .catch(() => alive.current && onOffline());

  useEffect(() => {
    alive.current = true;
    void checkPole();
    return () => {
      // Leaving mid-cast: the cast still counts, but nothing is shown (edge cases).
      alive.current = false;
    };
  }, []);

  const energy = stats?.energy.current ?? 0;
  const blocked = hasPole === false ? NO_POLE : energy < CAST_ENERGY ? TOO_TIRED : null;
  const disabled = rolling || hasPole === null || blocked !== null;

  const cast = async () => {
    if (disabled) return;
    setRolling(true);
    setResult(null);
    setRefusal(null);
    try {
      const [answer] = await Promise.all([castLine("trout-pond"), wait(prefersCalm() ? CALM_MS : TUMBLE_MS)]);
      if (!alive.current) return;
      if (answer.kind === "cast") {
        onStats(answer.result.stats);
        setResult(answer.result);
      } else {
        setRefusal(answer.message);
        onRefresh();
        void checkPole();
      }
      setRolling(false);
    } catch {
      if (alive.current) onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* The pond fills about the top half of the screen; frame 2 blinks in for a gentle ripple. */}
      <div data-testid="pond" className="relative h-[40vh] min-h-48 overflow-hidden rounded-2xl bg-sky-200 shadow-sm ring-1 ring-peach-100">
        <img src={sceneSrc("trout-pond-1")} alt="The Trout pond" className="absolute inset-0 h-full w-full object-cover" />
        <img
          src={sceneSrc("trout-pond-2")}
          alt=""
          data-testid="pond-ripple"
          className="pond-ripple absolute inset-0 h-full w-full object-cover"
        />
      </div>

      <div className="flex min-h-28 flex-col items-center justify-center gap-1 text-center">
        {rolling ? (
          <div data-testid="dice" aria-label="Rolling the dice" role="img" className="flex gap-3">
            <img src={gameIcon("d10")} alt="" width={64} height={64} className="dice-tumble h-16 w-16" />
            <img src={gameIcon("d10")} alt="" width={64} height={64} className="dice-tumble dice-tumble-2 h-16 w-16" />
          </div>
        ) : result ? (
          <div role="status" className="result-in flex flex-col items-center gap-1">
            <p className="text-sm text-stone-600">
              You rolled <span data-testid="roll" className="text-2xl font-bold tabular-nums text-bark">{result.roll}</span>
            </p>
            {result.catch ? (
              <p className="flex items-center gap-2 text-lg font-bold">
                <img src={itemIcon(result.catch.itemId)} alt="" width={40} height={40} className="h-10 w-10" />
                You caught a Trout!
              </p>
            ) : (
              <p className="text-lg font-semibold text-stone-700">Nothing bit. Try again.</p>
            )}
          </div>
        ) : refusal ? (
          <p role="status" className="font-semibold text-stone-700">{refusal}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => void cast()}
        disabled={disabled}
        aria-describedby={blocked && !rolling ? "fish-blocked" : undefined}
        className="flex min-h-11 w-full flex-col items-center rounded-xl bg-peach-600 px-6 py-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
      >
        <span className="text-lg">{rolling ? "Casting…" : "Fish"}</span>
        <span className="text-xs font-normal opacity-90">10 energy</span>
      </button>
      {blocked && !rolling && !refusal && (
        <p id="fish-blocked" className="text-center text-sm text-stone-600">
          {blocked}
        </p>
      )}
    </div>
  );
}
