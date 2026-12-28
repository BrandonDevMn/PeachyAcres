import { balance } from "@shared/balance";
import type { InventoryItem } from "@shared/items";
import { useCallback, useEffect, useRef, useState } from "react";
import { MINI_PICTURES, menuIcon } from "../../icons";
import { type MiniGameId, bestOf, keepBest } from "../../miniGames/score";
import { playSound } from "../../sound";
import FullScreen from "../FullScreen";
import RulesButton from "../Rules";
import ChopChop from "./ChopChop";
import DigSite from "./DigSite";
import TugOfWar from "./TugOfWar";

// The mini games at The Lucky Peach, docs/design/mini-games.md (MINI-1, MINI-4, MINI-12): each one's page, and a round that fills the
// screen. Everything happens on the phone (MINI-2).

const C = balance.miniGames;
export const GAME: Record<MiniGameId, { name: string; how: string }> = {
  "tug-of-war": { name: "Tug of War", how: "Hold anywhere to reel. Let go when the fish pulls, or the line snaps." },
  "dig-site": { name: "Dig Site", how: `You have ${C.dig.swings} swings to find ${C.rounds.finds} things. Crack the rock and dig where it glints.` },
  "chop-chop": { name: "Chop Chop", how: "Tap the side to chop from. Stay out from under the branches, and tap any beehive that falls." },
};

const button = "min-h-12 w-full rounded-xl px-6 text-lg font-semibold";
const main = `${button} bg-peach-600 text-white active:bg-peach-500`;
const side = `${button} border-2 border-peach-600 text-peach-600`;
const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="absolute inset-0 flex items-center justify-center bg-black/35 px-5">
    <section aria-label={title} className="max-h-[80%] w-full overflow-y-auto rounded-2xl bg-card p-5 text-center shadow-lg">
      <h2 className="font-rounded text-2xl font-bold text-peach-600">{title}</h2>
      {children}
    </section>
  </div>
);
const Best = ({ best }: { best: number }) => <p className="mt-2 font-semibold">{best ? `Your best: ${best}` : "No best score yet"}</p>;

interface Props {
  game: MiniGameId;
  farmer: string;
  /** The Bag, for the armor the farmer wears as they chop. */
  items: InventoryItem[] | null;
}

/** MINI-1: a game's own page. */
export default function MiniGameScreen(props: Props) {
  const [open, setOpen] = useState(false);
  const { game, farmer } = props;
  useEffect(() => warmPictures(game), [game]);
  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col items-center rounded-2xl bg-card p-5 text-center shadow-sm ring-1 ring-bark/10">
        <img src={menuIcon(game)} alt="" width={96} height={96} className="h-24 w-24 [image-rendering:pixelated]" />
        <p className="mt-3">{GAME[game].how}</p>
        <Best best={bestOf(game, farmer)} />
      </section>
      <button type="button" onClick={() => setOpen(true)} className={`${main} min-h-16 rounded-2xl shadow-sm`}>
        Play
      </button>
      {open && <Round {...props} onDone={() => setOpen(false)} />}
    </div>
  );
}

function Round({ game, farmer, items, onDone }: Props & { onDone: () => void }) {
  const [mode, setMode] = useState<"ready" | "playing" | "done">("ready");
  const [asking, setAsking] = useState(false);
  /** MINI-15: the rules are open, and the game waits. */
  const [reading, setReading] = useState(false);
  const [score, setScore] = useState(0);
  const [newBest, setNewBest] = useState(false);
  /** Each round is a game of its own. */
  const [round, setRound] = useState(0);
  const scored = useRef(0);
  const modeNow = useRef(mode);
  modeNow.current = mode;

  const onScore = useCallback((now: number) => {
    scored.current = now;
    setScore(now);
  }, []);
  const begin = () => {
    if (game === "tug-of-war") void playSound("fishing"); // the first cast
    setMode("playing");
  };
  const over = () => {
    if (modeNow.current !== "playing") return;
    setNewBest(keepBest(game, farmer, scored.current));
    setMode("done");
  };
  const again = () => {
    onScore(0);
    setRound(round + 1);
    begin();
  };

  useEffect(() => {
    // Another app, or the phone locked: it waits.
    const onHide = () => document.hidden && modeNow.current === "playing" && setAsking(true);
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  const { name, how } = GAME[game];
  const props = { paused: mode !== "playing" || asking || reading, score, onScore, onOver: over };
  return (
    <FullScreen label={name} onClose={() => (mode === "playing" ? setAsking(true) : onDone())}>
      <div className="absolute inset-0 select-none bg-bark">
        {game === "tug-of-war" ? <TugOfWar key={round} {...props} /> : game === "dig-site" ? <DigSite key={round} {...props} /> : <ChopChop key={round} {...props} items={items} />}
        {mode === "playing" && !asking && (
          <div className="absolute right-4 top-[calc(var(--safe-top,env(safe-area-inset-top))+4.25rem)]">
            <RulesButton page={`how:${game}`} onOpen={setReading} />
          </div>
        )}
        {mode === "ready" && (
          <Card title={name}>
            <p className="mt-2">{how}</p>
            <Best best={bestOf(game, farmer)} />
            <button type="button" onClick={begin} className={`${main} mt-5`}>
              Start
            </button>
          </Card>
        )}
        {asking && (
          <Card title="Leave the game?">
            <p className="mt-2">This round won't count.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => setAsking(false)} className={main}>
                Keep playing
              </button>
              <button type="button" onClick={onDone} className={side}>
                Leave
              </button>
            </div>
          </Card>
        )}
        {mode === "done" && (
          <Card title={newBest ? "New best!" : "Your score"}>
            <p data-testid="score" className="mt-2 font-rounded text-5xl font-bold tabular-nums">
              {score}
            </p>
            {!newBest && <Best best={bestOf(game, farmer)} />}
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={again} className={main}>
                Play again
              </button>
              <button type="button" onClick={onDone} className={side}>
                Done
              </button>
            </div>
          </Card>
        )}
      </div>
    </FullScreen>
  );
}

/** The pictures a game needs, read while the player looks at its page, so it doesn't open half drawn. */
function warmPictures(game: MiniGameId): void {
  const P = MINI_PICTURES;
  const files = { "tug-of-war": [P.water, P.shadow, P.bobber], "dig-site": [P.wall, ...P.rock], "chop-chop": [P.forest, P.trunk, P.branch, P.stump, P.hive] }[game];
  for (const file of files) new Image().src = file;
}
