import { chanceOf, findBonus, harderBy } from "@shared/chance";
import { useEffect, useRef, useState } from "react";
import { ITEMS, type InventoryItem, type ItemId } from "@shared/items";
import { pickOne, toolInfo, toolsOf } from "@shared/tools";
import { calm } from "../motion";
import { inUse, ownsAny, useMyTools, ownInfo } from "../myTools";
import AutoArrows from "./AutoArrows";
import CatchCard, { type Catch } from "./CatchCard";
import ToolCard from "./ToolCard";
import type { Battle, BattleEvent, PlayerStats, RealMonth, SkillView, StageView } from "@shared/types";
import { SKILL_NAME } from "../skills";
import type { Activity } from "../activities";
import { getInventory } from "../api";
import { outOfEnergy } from "../energy";
import { staysLonger } from "../rarity";
import { animIcon, itemIcon } from "../icons";
import { stageName, stageNumber } from "@shared/stages";
import { playedStage } from "../stages";
import { bossAt } from "@shared/bosses";
import BossCard from "./BossCard";
import { playSound } from "../sound";
import { showFirst } from "../fisheDex";
import type { FishId } from "@shared/fish";
import type { Page } from "../menus";
import { goesFor } from "@shared/mini-games";
import type { MiniFinishResponse, MiniStartResponse } from "@shared/types";
import { finishRound, startRound } from "../api";
import { type Kept, keptKey } from "../miniGames/kept";
import { readPhone, writePhone } from "../phoneStore";
import { useSwitch } from "../switches";
import MiniGame, { GAME, warmPictures } from "./miniGames/MiniGame";

export const FRAME_MS = 250;
export const MOTION_MS = 4 * FRAME_MS;
export const CALM_MS = 300;

/**
 * ACT-15: the pause before Auto's next go: time to read what the last one found. Longer with Reduce Motion, whose goes are
 * short, to stay under the request limit (BE-15).
 */
export const AUTO_GAP_MS = 950;
export const CALM_AUTO_GAP_MS = 1200;
/** FISHUI-3: how long a card lies face down, to see its color, before it turns itself over. */
export const FLIP_MS = 700;
/** FISHUI-4: how long Auto leaves an Epic, Legendary or Mythic fish up. The user's (2026-12-24). */
export const AUTO_BIG_CATCH_MS = 3000;
/** DEX-6: how long after a card starts turning over the pop-up for a first comes: once it has turned, and been seen. */
export const FIRST_FISH_MS = 1000;
export const CALM_FIRST_FISH_MS = 500;
const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const arrow = "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-peach-100 text-2xl font-bold text-peach-600 active:opacity-70 disabled:opacity-40";

/** "Stone, Coal and Iron Ore": a go finds 1 of each (GATHER-9). */
const listed = (finds: InventoryItem[]) => {
  const parts = finds.map((f) => (f.quantity > 1 ? `${f.quantity} ${NAMES[f.itemId]}` : NAMES[f.itemId]!));
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
};

/** ACT-4: more kinds than this are shown as pictures alone, to keep the message short. */
const NAMED_AT_MOST = 3;

/** ACT-4: what the last go came to: one message for everything it found. */
type Said = { line: string; finds: InventoryItem[] };
/** ACT-4: one of these, never the last one again. */
const pickLine = (lines: readonly string[], last: string | null) => {
  const fresh = lines.filter((l) => l !== last);
  return fresh[Math.floor(Math.random() * fresh.length)]!;
};

export default function ActivityScreen({
  activity,
  stats,
  items: known = null,
  skill,
  stage: furthest,
  pick,
  month,
  onPick,
  onItems,
  onStats,
  onRefresh,
  onOffline,
  onGo,
  onBattle,
  farmer = "",
}: {
  activity: Activity;
  stats: PlayerStats | undefined;
  items?: InventoryItem[] | null;
  skill?: SkillView;
  /** docs/design/stages.md: how far this activity is; left out until it has been read. */
  stage?: StageView;
  /** ACT-12: the number of the stage picked with back and forward, and picking another. */
  pick?: number;
  /** ACT-2: the real month, once it has been read, for its blessing. */
  month?: RealMonth;
  onPick?: (pick: number | undefined) => void;
  onItems?: (items: InventoryItem[]) => void;
  onStats: (stats: PlayerStats) => void;
  onRefresh: () => void;
  onOffline: () => void;
  onGo?: (page: Page) => void;
  onBattle?: (battle: Battle, events?: BattleEvent[]) => void;
  /** Whose round is kept on the phone (docs/design/mini-games.md MINI-5). */
  farmer?: string;
}) {
  const [items, setItems] = useState<InventoryItem[] | null>(known);
  const [moving, setMoving] = useState(false);
  const [auto, setAuto] = useState(false);
  /** Auto's first go doesn't wait: there's nothing to read yet. */
  const autoFirst = useRef(false);
  const [frame, setFrame] = useState(0);
  const [said, setSaid] = useState<Said | null>(null);
  const lastLine = useRef<string | null>(null);
  /** FISHUI-2: the last catch, on its card. */
  const [caught, setCaught] = useState<Catch | null>(null);
  const casts = useRef(0);
  /** DEX-6: a first whose pop-up hasn't come yet. */
  const firstDue = useRef<FishId | null>(null);
  const tellFirst = () => {
    if (firstDue.current) showFirst(firstDue.current);
    firstDue.current = null;
  };
  const [refused, setRefused] = useState<string | null>(null);
  const [toolPickerOpen, setToolPickerOpen] = useState(false);
  const alive = useRef(true);

  const readBag = () =>
    getInventory()
      .then((list) => alive.current && setItems(list))
      .catch(() => alive.current && onOffline());

  useEffect(() => {
    alive.current = true;
    void readBag();
    return () => {
      alive.current = false;
      tellFirst(); // leaving before the card has turned over
    };
  }, []);

  useEffect(() => {
    if (items) onItems?.(items);
  }, [items]);

  useEffect(() => {
    if (calm() || !moving) {
      setFrame(0);
      return;
    }
    const timer = window.setInterval(() => setFrame((now) => (now + 1) % 4), FRAME_MS);
    return () => window.clearInterval(timer);
  }, [moving]);

  // GATHER-8, SKILL-13: the one the player picked. The Wooden one stands in for none.
  const tools = useMyTools(items);
  const used = inUse(activity.tool, tools);
  const hasTool = ownsAny(activity.tool, tools);
  const tool = (used && ownInfo(used)) ?? toolsOf(activity.tool)[0]!;
  // STAGE-7: the stage being played, which may be one already cleared.
  const stage = furthest && playedStage(furthest, pick);
  const cleared = !!stage && stage !== furthest;
  // BOSS-2, ACT-16: a boss's stage of the mine is only the fight. The swing that leads there finishes first.
  const boss = stage && !moving && activity.skill === "mining" ? bossAt(stageNumber(stage)) : null;
  const turn = (by: 1 | -1) => {
    if (!furthest || !stage) return;
    const next = stageNumber(stage) + by;
    // Back at the furthest there's no pick, so clearing it moves on (ACT-12).
    onPick?.(next < stageNumber(furthest) ? next : undefined);
  };
  // SKILL-10, TIME-8: the skill's chance with the tool in use and the month's blessing, less what the stage takes off.
  const blessing = month ? findBonus(activity.skill, month) : 0;
  const harder = stage ? harderBy(stage) : 0; // STAGE-6
  const chance = skill ? chanceOf(skill.level, (used ? tool.bonus : 0) + blessing - harder) : null;
  const inBag = (items ?? [])
    .filter((i) => (activity.bag as readonly string[]).includes(i.itemId))
    .reduce((n, i) => n + i.quantity, 0);
  const blocked = hasTool === false ? "tool" : hasTool && !used ? "pick" : null;
  /** FISHUI-3: a catch is face down, about to turn itself over. */
  const waiting = !!caught && !caught.flipped && !moving;
  const flip = () => {
    if (!caught || caught.flipped) return;
    autoFirst.current = false; // the fish gets its time before Auto goes on
    if (caught.first) setAuto(false); // FISHUI-4
    setCaught({ ...caught, flipped: true });
  };
  /** DEX-6: the pop-up for a first is about to come. */
  const pausing = !!caught?.first && caught.flipped && !moving;
  const disabled = moving || waiting || pausing || hasTool === null || !stats || blocked !== null;
  /** DS-20: the button still works, and says so in a pop-up. */
  const tired = !!stats && hasTool === true && blocked === null && stats.energy.current < tool.energyPerGo;
  /** ACT-15: Auto shows as working between goes too, so nothing flickers. */
  const working = moving || auto || waiting || pausing;

  const addToBag = (finds: InventoryItem[]) =>
    setItems((now) =>
      finds.reduce(
        (list, found) =>
          list.some((i) => i.itemId === found.itemId)
            ? list.map((i) => (i.itemId === found.itemId ? { ...i, quantity: i.quantity + found.quantity } : i))
            : [...list, found],
        now ?? [],
      ),
    );
  /** ACT-4: one message, whatever was found. */
  const lineFor = (finds: InventoryItem[]) => {
    const opening = pickLine(finds.length > 0 ? activity.cheers : activity.misses, lastLine.current);
    lastLine.current = opening;
    const what = finds.length === 0 ? "" : finds.length === 1 ? activity.found(NAMES[finds[0]!.itemId]!, finds[0]!.quantity) : `You ${activity.skill === "fishing" ? "caught" : "found"} ${listed(finds)}!`;
    return `${opening} ${what}`.trim();
  };

  const go = async () => {
    if (disabled) return;
    if (tired) return outOfEnergy(tool.energyPerGo);
    setMoving(true);
    void playSound(activity.skill); // MISC-13
    setRefused(null);
    setCaught((now) => now && { ...now, flipped: true });
    try {
      const [answer] = await Promise.all([activity.act(cleared ? { world: stage.world, stage: stage.stage } : undefined), wait(calm() ? CALM_MS : MOTION_MS)]);
      firstDue.current = answer.kind === "done" && answer.first && answer.finds[0] ? (answer.finds[0].itemId as FishId) : null;
      if (!alive.current) return tellFirst();
      if (answer.kind === "done") {
        onStats(answer.stats);
        const { finds, rarity } = answer;
        const card = rarity && finds[0]; // FISHUI-2: the fish stays a surprise until it's turned over
        const line = lineFor(finds);
        setCaught(card ? { id: ++casts.current, fish: card.itemId as ItemId, rarity, flipped: false, first: answer.first, line } : null);
        setSaid({ line, finds });
        if (finds.length > 0) addToBag(finds);
      } else if (answer.kind === "battle") {
        onStats(answer.stats);
        setAuto(false);
        setMoving(false);
        onBattle?.(answer.battle);
        return;
      } else {
        setAuto(false);
        setRefused(answer.message);
        setSaid(null);
        setCaught(null);
        onRefresh();
        void readBag();
      }
      setMoving(false);
    } catch {
      if (alive.current) onOffline();
    }
  };

  // ACT-15: while Auto is on, the next go starts by itself, until something stops one.
  const next = useRef(go);
  next.current = go;
  const flipNow = useRef(flip);
  flipNow.current = flip;
  // FISHUI-3: nobody has to tap a card, with Auto or without.
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => flipNow.current(), FLIP_MS);
    return () => window.clearTimeout(timer);
  }, [waiting]);
  useEffect(() => {
    if (!pausing) return;
    const timer = window.setTimeout(() => {
      setCaught((now) => now && { ...now, first: false });
      tellFirst();
    }, calm() ? CALM_FIRST_FISH_MS : FIRST_FISH_MS);
    return () => window.clearTimeout(timer);
  }, [pausing]);
  useEffect(() => {
    if (!auto || moving || waiting || hasTool === null) return;
    const gap = caught && staysLonger(caught.rarity) ? AUTO_BIG_CATCH_MS : calm() ? CALM_AUTO_GAP_MS : AUTO_GAP_MS;
    if (blocked || tired) {
      const stop = () => {
        setAuto(false);
        if (tired) outOfEnergy(tool.energyPerGo);
      };
      if (!caught || autoFirst.current) return stop();
      const timer = window.setTimeout(stop, gap); // the pop-up doesn't cover a fish just turned over
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      autoFirst.current = false;
      void next.current();
    }, autoFirst.current ? 0 : gap);
    return () => window.clearTimeout(timer);
  }, [auto, moving, hasTool, blocked, tired, waiting]);

  // ACT-15: the find that leads to a boss stops Auto.
  const bossWaiting = !!furthest?.bossWaiting;
  useEffect(() => {
    if (bossWaiting) setAuto(false);
  }, [bossWaiting]);

  // MINI-1: with Beta features on, a mini game takes the button's and Auto's place.
  const beta = useSwitch("beta");
  const [round, setRound] = useState<MiniStartResponse | null>(null);
  /** Starting a round, or being given the last one. */
  const [readying, setReadying] = useState(false);
  const goes = stats ? goesFor(stats.energy.current, tool.energyPerGo, used?.usesLeft ?? Infinity) : 0;
  const brought = (result: MiniFinishResponse | null) => {
    setRound(null);
    if (!result) return void readBag();
    addToBag(result.finds);
    setSaid({ line: lineFor(result.finds), finds: result.finds });
    for (const fish of result.caught ?? []) if (fish.first) showFirst(fish.itemId); // DEX-6
  };
  useEffect(() => {
    if (!beta) return;
    warmPictures(activity.skill);
    // MINI-5: a round the phone closed on: what it had earned.
    const left = readPhone<Kept>(keptKey(farmer));
    if (!left) return;
    setReadying(true);
    finishRound(left)
      .then((result) => {
        writePhone(keptKey(farmer), null);
        if (!alive.current) return;
        setReadying(false);
        if (result) brought(result);
      })
      .catch(() => alive.current && onOffline());
  }, [beta]);
  const play = async () => {
    if (disabled || readying) return;
    if (tired) return outOfEnergy(tool.energyPerGo);
    setReadying(true);
    setRefused(null);
    try {
      const answer = await startRound({ skill: activity.skill, ...(cleared && { stage: { world: stage.world, stage: stage.stage } }) });
      if (!alive.current) return;
      setReadying(false);
      if (answer.kind === "refused") {
        setRefused(answer.message);
        setSaid(null);
        onRefresh();
        return void readBag();
      }
      onStats(answer.result.stats);
      setCaught(null);
      // Nothing to dig up or chop down: it says so, as a go does. At the pond the casts still have to be made.
      if (answer.result.finds.length === 0 && activity.skill !== "fishing") return setSaid({ line: lineFor([]), finds: [] });
      setRound(answer.result);
    } catch {
      if (alive.current) onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {round && <MiniGame key={round.roundId} skill={activity.skill} round={round} farmer={farmer} items={items} onDone={brought} onOffline={onOffline} />}
      {stage && (
        // STAGE-5, ACT-11: the stage and the way to the next one, between back and forward.
        <section data-testid="stage-line" aria-label="Stage" className="flex items-center gap-2 rounded-xl bg-card p-2 shadow-sm ring-1 ring-bark/10">
          <button type="button" aria-label="Back a stage" disabled={working || stageNumber(stage) === 1} onClick={() => turn(-1)} className={arrow}>
            <span aria-hidden="true">‹</span>
          </button>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center justify-between gap-2 text-sm font-semibold">
              <span>
                Stage {stageName(stageNumber(stage))}
                {harder > 0 && !boss && <span className="font-normal text-bark/70"> · {harder}% harder</span>}
              </span>
              <span className="tabular-nums text-bark/70">
                {cleared ? "Cleared" : boss ? "Boss" : `${stage.catches}/${stage.needed} ${activity.skill === "fishing" ? "catches" : "finds"}`}
              </span>
            </div>
            {!boss && (
              <div
                role="progressbar"
                aria-label="Way to the next stage"
                aria-valuemin={0}
                aria-valuemax={stage.needed}
                aria-valuenow={stage.catches}
                className="h-2 overflow-hidden rounded-full bg-peach-100"
              >
                <div className="h-full rounded-full bg-peach-600 transition-[width]" style={{ width: `${(stage.catches / stage.needed) * 100}%` }} />
              </div>
            )}
          </div>
          <button type="button" aria-label="Forward a stage" disabled={working || !cleared} onClick={() => turn(1)} className={arrow}>
            <span aria-hidden="true">›</span>
          </button>
        </section>
      )}

      {boss && (
        <BossCard
          key={boss.id}
          boss={boss}
          state={cleared ? "again" : "waiting"}
          stats={stats}
          items={items}
          onBattle={(battle, events) => onBattle?.(battle, events)}
          onStats={onStats}
          onRefresh={onRefresh}
          onGo={onGo}
          onOffline={onOffline}
        />
      )}

      {!boss && (
        <>
      <section
        data-testid="skill-line"
        aria-label={`${SKILL_NAME[activity.skill]} progress`}
        className="rounded-xl bg-card px-3 py-2 shadow-sm ring-1 ring-bark/10"
      >
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-between text-sm font-semibold">
            <span>{SKILL_NAME[activity.skill]} Lv {skill?.level ?? "—"}</span>
            {skill && (
              <span className="tabular-nums text-bark/70">
                {skill.xp}/{skill.xpToNext} XP
              </span>
            )}
          </div>
          <div
            role="progressbar"
            aria-label={`${SKILL_NAME[activity.skill]} skill progress`}
            aria-valuemin={0}
            aria-valuemax={skill?.xpToNext ?? 1}
            aria-valuenow={skill?.xp ?? 0}
            className="h-2 overflow-hidden rounded-full bg-peach-100"
          >
            <div className="h-full rounded-full bg-orchard transition-[width]" style={{ width: `${skill ? (skill.xp / skill.xpToNext) * 100 : 0}%` }} />
          </div>
        </div>
      </section>

      {beta ? (
        <button
          type="button"
          onClick={() => void play()}
          disabled={disabled || readying}
          aria-describedby={blocked ? "act-blocked" : undefined}
          className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-peach-600 px-3 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
        >
          <img src={animIcon(activity.frames[0]!)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 [image-rendering:pixelated]" />
          <span className="flex min-w-0 flex-col">
            <span className="text-lg leading-tight">Play {GAME[activity.skill].name}</span>
            <span className="text-sm font-normal opacity-90">{`${goes || 1} ${goes > 1 ? "goes" : "go"} · ${(goes || 1) * tool.energyPerGo} energy${chance !== null ? ` · ${chance}% chance each` : ""}`}</span>
          </span>
        </button>
      ) : (
      <div className="flex gap-2" aria-label="Activity actions">
        <button
          type="button"
          onClick={() => void go()}
          disabled={disabled || auto}
          aria-describedby={blocked && !moving ? "act-blocked" : undefined}
          className={`flex min-h-16 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-peach-600 px-2 font-semibold text-white shadow-sm active:bg-peach-500 ${working ? "" : "disabled:bg-stone-300 disabled:text-stone-600"}`}
        >
          {/* ACT-1: the tool alone, at rest, and swinging while a go is under way. */}
          <img data-testid="swing" data-frame={frame + 1} src={animIcon(activity.frames[frame]!)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 [image-rendering:pixelated]" />
          <span className="flex min-w-0 flex-col">
            <span className="text-lg leading-tight">{working ? activity.busy : activity.button}</span>
            <span className="text-sm font-normal opacity-90">{`${tool.energyPerGo} energy${chance !== null ? ` · ${chance}% chance` : ""}`}</span>
          </span>
        </button>
        {/* ACT-15: a go after another until it's tapped again or can't. */}
        <button
          type="button"
          aria-pressed={auto}
          onClick={() => {
            autoFirst.current = true;
            setAuto((on) => !on);
          }}
          disabled={!auto && (hasTool === null || !stats || blocked !== null)}
          className={`flex min-h-16 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-semibold shadow-sm disabled:border-stone-300 disabled:bg-stone-300 disabled:text-stone-600 ${auto ? "border-orchard bg-orchard text-white" : "border-peach-600 bg-card text-peach-600"}`}
        >
          <AutoArrows turning={auto} />
          <span>Auto</span>
        </button>
      </div>
      )}
        </>
      )}

      {/* ACT-4: one message a go, in a box of one height, so nothing under it moves. On a boss's stage, only the find that led there. */}
      {(!boss || (said && !cleared)) && <div role="status" aria-live="polite" data-testid="latest-find" data-found={said ? said.finds.length > 0 : undefined} className={`flex ${activity.skill === "fishing" ? "h-36" : "h-24"} flex-col items-center justify-center gap-1.5 rounded-xl px-2 text-center ${said?.finds.length ? "bg-orchard/15 ring-1 ring-orchard" : "bg-card ring-1 ring-bark/10"} ${moving ? "opacity-60" : ""}`}>
        {refused ? (
          <p className="text-sm font-semibold text-bark/80">{refused}</p>
        ) : caught ? (
          <CatchCard key={caught.id} caught={caught} />
        ) : said ? (
          <>
            <p className={`line-clamp-2 font-semibold leading-snug ${said.finds.length ? "text-bark" : "text-bark/70"}`}>
              {said.finds.length > NAMED_AT_MOST ? (
                <>
                  <span className="sr-only">{said.line}</span>
                  <span aria-hidden="true">{said.line.slice(0, said.line.indexOf("You "))}Look at all this!</span>
                </>
              ) : (
                said.line
              )}
            </p>
            {said.finds.length > 0 && (
              <span className="flex justify-center gap-0.5">
                {said.finds.map((f) => (
                  <img key={f.itemId} src={itemIcon(f.itemId)} alt="" width={32} height={32} className={said.finds.length > 8 ? "h-6 w-6" : "h-8 w-8"} />
                ))}
              </span>
            )}
          </>
        ) : (
          <p className="text-sm text-bark/60">What you find shows up here.</p>
        )}
      </div>}

      {!boss && <ToolCard kind={activity.tool} items={items} noTool={activity.noTool} open={toolPickerOpen} onOpen={setToolPickerOpen} onOffline={onOffline} />}

      <div data-testid="carry" className="sr-only">
        <p>Tool: {used ? NAMES[used.itemId] : hasTool === false || blocked === "pick" ? "none" : "…"}</p>
        <p>In your bag: {inBag} {activity.bagWord}</p>
      </div>

      {blocked && !boss && !working && !refused && (
        <div className="flex flex-col items-center gap-2 text-center">
          <p id="act-blocked" className="text-sm text-bark/80">
            {blocked === "tool" ? activity.noTool : pickOne(activity.tool)}
          </p>
          {blocked === "pick" && (
            <button type="button" onClick={() => setToolPickerOpen(true)} className="min-h-11 min-w-11 rounded-xl border-2 border-peach-600 px-5 font-semibold text-peach-600">
              Your tools
            </button>
          )}
          {onGo && blocked === "tool" && (
            <button
              type="button"
              onClick={() => onGo(activity.giver.page)}
              className="min-h-11 min-w-11 rounded-xl border-2 border-peach-600 px-5 font-semibold text-peach-600"
            >
              {activity.giver.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
