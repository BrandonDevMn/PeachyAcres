import { balance } from "@shared/balance";
import { useContext, useEffect, useRef, useState } from "react";
import { useWornArmor } from "../../avatarArt";
import { MINI_PICTURES, itemIcon } from "../../icons";
import { type Side, chop, chopOver, hiveAt, hivesIn, logAt, newTree } from "../../miniGames/chop";
import { chopScore } from "../../miniGames/score";
import { calm } from "../../motion";
import { playSound } from "../../sound";
import { TOOL_DONE_EVENT, TOOL_USE_EVENT } from "../../toolUse";
import AvatarFigure from "../AvatarFigure";
import { OutfitContext } from "../AvatarScenes";
import { Bar, Behind, type MiniGameProps, Shout, Top, useAfter, useFrames } from "./shared";

// Chop Chop, docs/design/mini-games.md MINI-10: chop from the side without the branch, and tap a falling beehive.
// Everything is sized by the screen's width (cqw), so it's the same picture on every phone.

const C = balance.miniGames.chop;
const S = balance.miniGames.score;
const LOGS = balance.miniGames.rounds.logs;
/** How long the end stays up before the score. */
export const END_MS = 1100;
/** Pieces of the tree drawn at once, enough for the tallest phone. */
const SHOWN = 9;
/** In hundredths of the width: a piece of trunk, the ground, and the stump's height. */
const PIECE = 29.5;
const GROUND = 24;
const STUMP = 20.5;

interface Hive {
  log: number;
  side: Side;
  /** 0 at the top, 1 on the ground. */
  fallen: number;
}

export default function ChopChop({ paused, score, items, onScore, onOver }: MiniGameProps & { items: Parameters<typeof useWornArmor>[0] }) {
  const avatar = useContext(OutfitContext);
  const armor = useWornArmor(items);
  const [tree, setTree] = useState(() => newTree(LOGS, Math.random));
  const [seconds, setSeconds] = useState<number>(C.seconds);
  const [hives, setHives] = useState<Hive[]>([]);
  const [hiveLogs] = useState(() => hivesIn(LOGS, Math.random));
  const [caught, setCaught] = useState(0);
  const [gained, setGained] = useState<{ n: number; points: number; itemId: "oak-wood" | "honey" } | null>(null);
  const begun = useRef(false);
  const [flying, setFlying] = useState<{ n: number; from: Side } | null>(null);
  const late = seconds <= 0;
  const stopped = chopOver(tree) || late;
  // The last beehive may still be caught, unless a branch ended it.
  const over = tree.bumped || (stopped && hives.length === 0);
  useAfter(over && !paused, END_MS, onOver);

  const down = tree.chopped >= tree.chops && !tree.bumped;
  // The clock has stopped once the tree is down, so this settles.
  const total = chopScore(tree.chopped, caught, down, seconds);
  useEffect(() => onScore(total), [total]);

  const gain = (points: number, itemId: "oak-wood" | "honey") => setGained((g) => ({ n: (g?.n ?? 0) + 1, points, itemId }));
  useFrames(!over && !paused, (dt) => {
    const step = dt * (calm() ? balance.miniGames.calmSpeed : 1);
    // The clock waits for the first chop.
    if (begun.current && !stopped) setSeconds((s) => Math.max(0, s - step));
    if (hives.length) setHives((all) => all.map((h) => ({ ...h, fallen: h.fallen + step / C.hiveSeconds })).filter((h) => h.fallen < 1));
  });

  const swing = (side: Side) => {
    if (paused || stopped) return;
    begun.current = true;
    void playSound("foraging");
    window.dispatchEvent(new CustomEvent(TOOL_USE_EVENT, { detail: "axe" }));
    const next = chop(tree, side);
    setTree(next);
    if (next.chopped > tree.chopped) {
      setFlying({ n: next.chopped, from: side });
      const log = Math.ceil(next.chopped / C.chopsPerLog) - 1;
      if (logAt(log) === next.chopped) gain(S.chop * C.chopsPerLog, "oak-wood");
      if (hiveLogs.includes(log) && hiveAt(log) === next.chopped) setHives((all) => [...all, { log, side: log % 2 ? "left" : "right", fallen: 0 }]);
    }
    if (next.bumped) window.dispatchEvent(new CustomEvent(TOOL_DONE_EVENT, { detail: "flinch" }));
  };
  const catchHive = (hive: Hive) => {
    if (paused || tree.bumped) return;
    setHives((all) => all.filter((h) => h.log !== hive.log));
    setCaught((n) => n + 1);
    gain(S.hive, "honey");
  };

  const left = tree.chops - tree.chopped;
  return (
    <div className="absolute inset-0 overflow-hidden [container-type:size]">
      <Behind src={MINI_PICTURES.forest} />
      <img src={MINI_PICTURES.stump} alt="" draggable={false} className="pointer-events-none absolute left-1/2 -translate-x-1/2" style={{ width: "47.5cqw", bottom: `${GROUND - 4}cqw` }} />
      <div key={`tree:${tree.chopped}`} data-testid="tree" className={`pointer-events-none absolute inset-0 ${tree.chopped ? "mini-drop" : ""}`}>
        {Array.from({ length: Math.min(SHOWN, Math.max(0, tree.branches.length - tree.chopped)) }, (_, i) => {
          const branch = tree.branches[tree.chopped + i];
          const bottom = `${GROUND - 4.6 + STUMP + i * PIECE}cqw`;
          return (
            <div key={i} className="absolute" style={{ bottom, left: `${50 - PIECE / 2}cqw`, width: `${PIECE}cqw`, height: `${PIECE + 0.2}cqw` }}>
              {branch && (
                <img data-branch={branch} src={MINI_PICTURES.branch} alt="" draggable={false} className={`absolute max-w-none ${branch === "left" ? "right-[96%] -scale-x-100" : "left-[96%]"}`} style={{ width: "34cqw", bottom: "28%" }} />
              )}
              {/* Every other piece is upside down, so the bark meets at every join. */}
              <img src={MINI_PICTURES.trunk} alt="" draggable={false} className={`absolute inset-0 h-full w-full ${(tree.chopped + i) % 2 ? "-scale-y-100" : ""}`} />
            </div>
          );
        })}
      </div>
      {flying && (
        <img
          key={`flying:${flying.n}`}
          src={MINI_PICTURES.trunk}
          alt=""
          draggable={false}
          className="mini-fly pointer-events-none absolute"
          style={{ bottom: `${GROUND - 4.6 + STUMP}cqw`, left: `${50 - PIECE / 2}cqw`, width: `${PIECE}cqw`, "--away": flying.from === "left" ? "70cqw" : "-70cqw", "--spin": flying.from === "left" ? "80deg" : "-80deg" } as React.CSSProperties}
        />
      )}
      <div data-testid="chopper" data-side={tree.side} className="pointer-events-none absolute -translate-x-1/2" style={{ bottom: `${GROUND - 6}cqw`, height: "46cqw", left: tree.side === "left" ? "19cqw" : "81cqw" }}>
        <div className={`h-full ${tree.side === "right" ? "-scale-x-100" : ""}`}>
          <AvatarFigure avatar={avatar} armor={armor} acts className="h-full" />
        </div>
      </div>
      {(["left", "right"] as const).map((side) => (
        <button
          key={side}
          type="button"
          aria-label={`Chop from the ${side}`}
          onPointerDown={() => swing(side)}
          onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && swing(side)}
          onContextMenu={(e) => e.preventDefault()}
          className={`absolute inset-y-0 flex w-1/2 touch-none items-end justify-center active:transform-none ${side === "left" ? "left-0" : "right-0"}`}
        >
          <span aria-hidden="true" className="mb-[calc(var(--safe-bottom,env(safe-area-inset-bottom))+0.75rem)] flex h-14 w-14 items-center justify-center rounded-full bg-card/90 text-2xl font-bold text-peach-600 shadow-md">
            {side === "left" ? "‹" : "›"}
          </span>
        </button>
      ))}
      {hives.map((h) => (
        <button key={`hive:${h.log}`} type="button" aria-label="Catch the beehive" onPointerDown={() => catchHive(h)} onKeyDown={(e) => (e.key === " " || e.key === "Enter") && catchHive(h)} className="absolute touch-none p-2 active:transform-none" style={{ width: "27cqw", left: h.side === "left" ? "4cqw" : "69cqw", top: `calc(${14 + h.fallen * 72}cqh - 13cqw)` }}>
          <img src={MINI_PICTURES.hive} alt="" draggable={false} className="pointer-events-none w-full" />
        </button>
      ))}
      {gained && (
        <span key={`gained:${gained.n}`} aria-hidden="true" className="mini-rise pointer-events-none absolute left-1/2 top-[38%] -ml-14 flex w-28 items-center justify-center rounded-full bg-card/90 py-1 text-lg font-bold shadow-md">
          +{gained.points} <img src={itemIcon(gained.itemId)} alt="" className="h-9 w-9 [image-rendering:pixelated]" />
        </span>
      )}
      <Top>
        <span className="mb-1 flex justify-between">
          <span>
            {left} to chop · {score}
          </span>
          <span className="tabular-nums">{Math.ceil(seconds)}s</span>
        </span>
        <Bar label="Time left" share={seconds / C.seconds} color={seconds < 5 ? "bg-red-600" : "bg-orchard"} />
      </Top>
      <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-4 top-[28%]">
        {over && <Shout>{tree.bumped ? "Bonk!" : late ? "Time's up!" : "Timber!"}</Shout>}
      </div>
    </div>
  );
}
