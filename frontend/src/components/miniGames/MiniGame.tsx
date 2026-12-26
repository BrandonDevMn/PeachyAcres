import { balance } from "@shared/balance";
import { type InventoryItem, itemName } from "@shared/items";
import type { MiniFinishResponse, MiniStartResponse, StageSkill } from "@shared/types";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishRound } from "../../api";
import { CARD_BACK, MINI_PICTURES, itemIcon } from "../../icons";
import { calm } from "../../motion";
import { writePhone } from "../../phoneStore";
import { RARITY_COLOR, RARITY_NAME } from "../../rarity";
import { type Kept, keptKey } from "../../miniGames/kept";
import { playSound } from "../../sound";
import FullScreen from "../FullScreen";
import ChopChop from "./ChopChop";
import DigSite from "./DigSite";
import TugOfWar from "./TugOfWar";

// A round of a mini game, docs/design/mini-games.md (MINI-4, MINI-5, MINI-12): how to play, the game, then what it brought. It fills the screen.

const C = balance.miniGames;
export const GAME: Record<StageSkill, { name: string; how: string }> = {
  fishing: { name: "Tug of War", how: "Hold anywhere to reel. Let go when the fish pulls, or the line snaps." },
  mining: { name: "Dig Site", how: `You have ${C.dig.swings} swings. Crack the rock and dig where it glints.` },
  foraging: { name: "Chop Chop", how: "Tap the side to chop from. Stay out from under the branches, and tap any beehive that falls." },
};
const FIRST_CARD_MS = 600;
const NEXT_CARD_MS = 450;

const button = "min-h-12 w-full rounded-xl px-6 text-lg font-semibold";
const main = `${button} bg-peach-600 text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600`;
const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="absolute inset-0 flex items-center justify-center bg-black/35 px-5">
    <section aria-label={title} className="max-h-[80%] w-full overflow-y-auto rounded-2xl bg-card p-5 text-center shadow-lg">
      <h2 className="font-rounded text-2xl font-bold text-peach-600">{title}</h2>
      {children}
    </section>
  </div>
);

/** MINI-7: the fish landed, each a card that turns over after the one before (FISHUI-2, FISHUI-3). */
function Cards({ caught }: { caught: NonNullable<MiniFinishResponse["caught"]> }) {
  const [turned, setTurned] = useState(calm() ? caught.length : 0);
  useEffect(() => {
    if (turned >= caught.length) return;
    const timer = window.setTimeout(() => setTurned(turned + 1), turned ? NEXT_CARD_MS : FIRST_CARD_MS);
    return () => window.clearTimeout(timer);
  }, [turned, caught.length]);
  const face = "catch-face absolute inset-0 flex items-center justify-center rounded-xl border-4 [border-color:var(--rarity)]";
  return (
    <ul className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-4">
      {caught.map(({ itemId, rarity }, i) => {
        const up = i < turned;
        return (
          <li key={i} className="flex w-[88px] flex-col items-center gap-1 text-sm font-semibold leading-tight" style={{ "--rarity": RARITY_COLOR[rarity], "--glow": "10px" } as React.CSSProperties}>
            <div role="img" aria-label={up ? `${itemName(itemId)}, ${RARITY_NAME[rarity]}` : `${RARITY_NAME[rarity]} catch, face down`} className={`catch-card relative h-28 w-[84px] rounded-xl ${up ? "catch-flipped" : "catch-waiting"}`}>
              <span className="catch-turn absolute inset-0">
                <span className={`${face} bg-peach-100`}>
                  <img src={CARD_BACK} alt="" draggable={false} className="h-full w-full rounded-lg object-cover" />
                </span>
                <span className={`${face} catch-front bg-card`}>{up && <img src={itemIcon(itemId)} alt="" className="h-16 w-16 [image-rendering:pixelated]" />}</span>
              </span>
            </div>
            <span aria-hidden="true" className="min-h-9">
              {up ? itemName(itemId) : RARITY_NAME[rarity]}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default function MiniGame({
  skill,
  round,
  farmer,
  items,
  onDone,
  onOffline,
}: {
  skill: StageSkill;
  round: MiniStartResponse;
  farmer: string;
  items: InventoryItem[] | null;
  /** What it brought, once it's been seen; null when the server had already ended it. */
  onDone: (result: MiniFinishResponse | null) => void;
  onOffline: () => void;
}) {
  const [mode, setMode] = useState<"ready" | "playing" | "paying" | "done">("ready");
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<MiniFinishResponse | null>(null);
  const kept = useRef<number[]>([]);
  const finished = useRef(false);
  const alive = useRef(true);
  const onDoneNow = useRef(onDone);
  onDoneNow.current = onDone;
  const modeNow = useRef(mode);
  modeNow.current = mode;

  const earn = (more: number[]) => {
    kept.current = [...new Set([...kept.current, ...more])]; // the server refuses one named twice
    // MINI-5: if the phone closes the game now, what's been earned is asked for when it next opens.
    writePhone(keptKey(farmer), { roundId: round.roundId, kept: kept.current } satisfies Kept);
  };
  const finish = useCallback(async () => {
    if (finished.current) return;
    finished.current = true;
    setAsking(false);
    setMode("paying");
    try {
      const got = await finishRound({ roundId: round.roundId, kept: kept.current });
      writePhone(keptKey(farmer), null);
      if (!alive.current) return;
      setResult(got);
      setMode("done");
    } catch {
      if (alive.current) onOffline();
    }
  }, [round.roundId, farmer, onOffline]);

  useEffect(() => {
    alive.current = true;
    // Another app, or the phone locked: it waits.
    const onHide = () => document.hidden && modeNow.current === "playing" && setAsking(true);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      alive.current = false;
    };
  }, []);

  const close = useRef(() => {});
  close.current = () => {
    if (mode === "done") onDoneNow.current(result);
    else if (mode !== "paying") setAsking(true);
  };

  const game = GAME[skill];
  const paused = mode !== "playing" || asking;
  const props = { round, paused, onEarn: earn, onOver: () => void finish() };
  const lost = round.finds.length - (result?.finds.reduce((n, f) => n + f.quantity, 0) ?? 0);
  const LOST: Record<StageSkill, string> = { fishing: `${lost} got away.`, mining: `${lost} stayed in the rock.`, foraging: `${lost} stayed in the woods.` };
  return (
    <FullScreen label={game.name} onClose={() => close.current()}>
      <div className="absolute inset-0 select-none bg-bark">
        {skill === "fishing" ? <TugOfWar {...props} /> : skill === "mining" ? <DigSite {...props} /> : <ChopChop {...props} items={items} />}
        {mode === "ready" && !asking && (
          <Card title={game.name}>
            <p className="mt-2">{game.how}</p>
            <button
              type="button"
              onClick={() => {
                if (skill === "fishing") void playSound("fishing"); // the first cast
                setMode("playing");
              }}
              className={`${main} mt-5`}
            >
              Start
            </button>
          </Card>
        )}
        {asking && (
          <Card title="Leave the game?">
            <p className="mt-2">You keep what you've earned so far. The rest is lost, and so is the energy.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => setAsking(false)} className={main}>
                Keep playing
              </button>
              <button type="button" onClick={() => void finish()} className={`${button} border-2 border-peach-600 text-peach-600`}>
                Leave
              </button>
            </div>
          </Card>
        )}
        {mode === "paying" && (
          <Card title={game.name}>
            <p className="mt-2">Gathering it up…</p>
          </Card>
        )}
        {mode === "done" && (
          <Card title={!result ? "This round was already over" : result.finds.length ? (skill === "fishing" ? "Your catch" : "Your finds") : "Nothing this time"}>
            {result?.caught?.length ? (
              <Cards caught={result.caught} />
            ) : (
              <ul className="mt-3 flex flex-wrap justify-center gap-3">
                {result?.finds.map((f) => (
                  <li key={f.itemId} className="flex w-24 flex-col items-center text-sm font-semibold leading-tight">
                    <img src={itemIcon(f.itemId)} alt="" className="h-12 w-12 [image-rendering:pixelated]" />
                    {f.quantity} {itemName(f.itemId)}
                  </li>
                ))}
              </ul>
            )}
            {result && lost > 0 && <p className="mt-3 text-bark/70">{LOST[skill]}</p>}
            <button type="button" onClick={() => onDone(result)} className={`${main} mt-5`}>
              Done
            </button>
          </Card>
        )}
      </div>
    </FullScreen>
  );
}

/** The pictures a game needs, read while the player looks at the page, so it doesn't open half drawn. */
export function warmPictures(skill: StageSkill): void {
  const P = MINI_PICTURES;
  const files = { fishing: [P.water, P.shadow, P.bobber], mining: [P.wall, ...P.rock], foraging: [P.forest, P.trunk, P.branch, P.stump, P.hive] }[skill];
  for (const file of files) new Image().src = file;
}
