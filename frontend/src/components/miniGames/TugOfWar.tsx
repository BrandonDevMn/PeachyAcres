import { balance } from "@shared/balance";
import { useEffect, useRef, useState } from "react";
import { MINI_PICTURES } from "../../icons";
import { fishScore } from "../../miniGames/score";
import { type Fight, STEP, newFight, stepFight } from "../../miniGames/tug";
import { calm } from "../../motion";
import { playSound } from "../../sound";
import { Bar, Behind, type MiniGameProps, Shout, Top, useAfter, useFrames } from "./shared";

// Tug of War, docs/design/mini-games.md MINI-7: hold to reel, let go when the fish pulls.

const T = balance.miniGames.tug;
const FISH = balance.miniGames.rounds.fish;
/** How long a cast takes to get a bite, and how long what came of it stays up. */
export const CAST_MS = 700;
export const SAY_MS = 800;

type Phase = "cast" | "fight" | "landed" | "away";
const SAYS: Record<Exclude<Phase, "fight">, string> = { cast: "Casting…", landed: "Got one!", away: "It got away." };
const MARK: Record<string, [string, string]> = { landed: ["✓", "bg-orchard text-white"], away: ["✕", "bg-peach-100 text-peach-600"] };

export default function TugOfWar({ paused, score, onScore, onOver }: MiniGameProps) {
  const [go, setGo] = useState(0);
  const [phase, setPhase] = useState<Phase>("cast");
  const [past, setPast] = useState<Phase[]>([]);
  const [fight, setFight] = useState<Fight>(() => newFight(Math.random));
  const [holding, setHolding] = useState(false);
  const now = useRef(fight);
  const owed = useRef(0);

  // A finger lifted while the game waits is never heard, so waiting lets go.
  useEffect(() => {
    if (paused) setHolding(false);
  }, [paused]);

  const settle = (how: Phase) => {
    setPhase(how);
    setPast((p) => [...p, how]);
  };
  useAfter(phase === "cast" && !paused, CAST_MS, () => {
    now.current = newFight(Math.random);
    owed.current = 0;
    setFight(now.current);
    setPhase("fight");
  });
  useAfter(phase !== "cast" && phase !== "fight" && !paused, SAY_MS, () => {
    if (go + 1 >= FISH) return onOver();
    void playSound("fishing");
    setGo(go + 1);
    setPhase("cast");
  });
  useFrames(phase === "fight" && !paused, (seconds) => {
    if (now.current.state !== "on") return; // a frame can come before the page has heard it's over
    owed.current += seconds * (calm() ? balance.miniGames.calmSpeed : 1);
    while (owed.current >= STEP) {
      now.current = stepFight(now.current, holding, Math.random);
      owed.current -= STEP;
    }
    setFight(now.current);
    if (now.current.state === "on") return;
    if (now.current.state === "landed") onScore(score + fishScore(now.current.time));
    settle(now.current.state);
  });

  const fighting = phase === "fight";
  const x = 50 + (fighting ? Math.sin(fight.time * 1.7) * 18 : 0);
  const y = 66 - (phase === "landed" ? 1 : fight.way) * 38;
  const hot = fight.strain >= T.red;
  return (
    <div className="absolute inset-0 overflow-hidden">
      <Behind src={MINI_PICTURES.water} />
      {(fighting || phase === "landed") && (
        <>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
            <line x1={50} y1={19} x2={x} y2={y} stroke={hot ? "#e0452f" : "#fffdf8"} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
          </svg>
          <div data-testid="tug-fish" className="pointer-events-none absolute w-36 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
            <div className={fighting && fight.pulling ? "mini-pull" : ""}>
              <img src={MINI_PICTURES.shadow} alt="" draggable={false} className={`w-full opacity-95 ${Math.cos(fight.time * 1.7) < 0 ? "-scale-x-100" : ""}`} />
            </div>
          </div>
        </>
      )}
      <img src={MINI_PICTURES.bobber} alt="" draggable={false} className={`pointer-events-none absolute left-1/2 top-[13%] w-12 -translate-x-1/2 ${phase === "cast" ? "mini-knock" : ""}`} style={fighting ? { transform: `translateY(${fight.pulling ? 14 : 4}px)` } : undefined} />
      <button
        type="button"
        aria-label="Reel"
        aria-pressed={holding}
        onPointerDown={() => setHolding(true)}
        onPointerUp={() => setHolding(false)}
        onPointerCancel={() => setHolding(false)}
        onPointerLeave={() => setHolding(false)}
        onKeyDown={(e) => (e.key === " " || e.key === "Enter") && setHolding(true)}
        onKeyUp={() => setHolding(false)}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 touch-none active:transform-none"
      />
      <Top>
        <span className="flex items-center justify-between gap-2">
          <span>
            Fish {go + 1} of {FISH} · {score}
          </span>
          <span className="flex gap-1">
            {Array.from({ length: FISH }, (_, i) => {
              const [mark, color] = MARK[past[i] ?? ""] ?? ["", "bg-card ring-1 ring-bark/30"];
              return (
                <span key={i} aria-hidden="true" className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${color}`}>
                  {mark}
                </span>
              );
            })}
          </span>
        </span>
      </Top>
      <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-4 bottom-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+9.5rem)]">
        <Shout className={fighting && fight.pulling ? "!text-[#ffd76a]" : ""}>{fighting ? (fight.pulling ? "Let go!" : "Hold to reel") : SAYS[phase]}</Shout>
      </div>
      <div className="pointer-events-none absolute inset-x-4 bottom-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+1.5rem)] flex flex-col gap-2 rounded-2xl bg-card/90 p-3 text-sm font-semibold shadow-md">
        <span className="flex justify-between">
          <span>Line</span>
          <span className={hot ? "text-red-700" : "text-bark/70"}>{hot ? "About to snap!" : "Holding"}</span>
        </span>
        <Bar label="How tight the line is" share={fighting ? fight.strain : 0} color={hot ? "bg-red-600" : "bg-orchard"}>
          <span className="absolute inset-y-0 right-0 border-l-2 border-red-700 bg-red-600/20" style={{ width: `${(1 - T.red) * 100}%` }} />
        </Bar>
        <span>Fish</span>
        <Bar label="How near the fish is" share={fighting ? fight.way : phase === "landed" ? 1 : 0} />
      </div>
    </div>
  );
}
