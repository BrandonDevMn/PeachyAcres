import { chanceOf, findBonus, harderBy } from "@shared/chance";
import { useEffect, useRef, useState } from "react";
import { ITEMS, type InventoryItem } from "@shared/items";
import { pickOne, toolInfo, toolsOf } from "@shared/tools";
import { inUse, ownsAny, useMyTools } from "../myTools";
import { Hero } from "./Hero";
import ChanceCard from "./ChanceCard";
import ToolCard from "./ToolCard";
import type { Battle, PlayerStats, RealMonth, SkillView, StageView } from "@shared/types";
import { SKILL_NAME } from "../skills";
import type { Activity } from "../activities";
import { getInventory } from "../api";
import { outOfEnergy } from "../energy";
import { animIcon, itemIcon, sceneSrc } from "../icons";
import { stageName, stageNumber } from "@shared/stages";
import { playedStage } from "../stages";
import type { Page } from "../menus";
import type { Toast } from "./Toasts";

export const FRAME_MS = 250;
export const MOTION_MS = 4 * FRAME_MS;
export const CALM_MS = 300;

const REACTION_MS = 700;
/** ACT-15: the pause before Auto's next go; longer with Reduce Motion, whose goes are short, to stay under the request limit (BE-15). */
export const AUTO_GAP_MS = 250;
export const CALM_AUTO_GAP_MS = 900;
const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const prefersCalm = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const arrow = "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-peach-100 text-2xl font-bold text-peach-600 active:opacity-70 disabled:opacity-40";

/** "3 Stone, 1 Coal and 1 Iron Ore". */
const listed = (finds: InventoryItem[]) => {
  const parts = finds.map((f) => `${f.quantity} ${NAMES[f.itemId]}`);
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
};

type Phase = "idle" | "action" | "success" | "failure";
type Shown = { finds: InventoryItem[] } | { refused: string } | null;
const PHASE_ROW: Record<Phase, number> = { idle: 0, action: 1, success: 2, failure: 3 };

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
  onToast,
  onBattle,
}: {
  activity: Activity;
  stats: PlayerStats | undefined;
  items?: InventoryItem[] | null;
  skill?: SkillView;
  /** docs/design/stages.md: how far this activity is; left out until it has been read. */
  stage?: StageView;
  /** ACT-12: the number of the stage picked with back and forward, and picking another. */
  pick?: number;
  /** ACT-13: the real month, once it has been read. */
  month?: RealMonth;
  onPick?: (pick: number | undefined) => void;
  onItems?: (items: InventoryItem[]) => void;
  onStats: (stats: PlayerStats) => void;
  onRefresh: () => void;
  onOffline: () => void;
  onGo?: (page: Page) => void;
  onToast?: (toast: Toast) => void;
  onBattle?: (battle: Battle) => void;
}) {
  const [items, setItems] = useState<InventoryItem[] | null>(known);
  const [moving, setMoving] = useState(false);
  const [auto, setAuto] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [frame, setFrame] = useState(0);
  const [shown, setShown] = useState<Shown>(null);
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
    };
  }, []);

  useEffect(() => {
    if (items) onItems?.(items);
  }, [items]);

  useEffect(() => {
    if (prefersCalm() || phase === "idle") {
      setFrame(0);
      return;
    }
    const timer = window.setInterval(() => setFrame((now) => (now + 1) % 4), FRAME_MS);
    return () => window.clearInterval(timer);
  }, [phase]);

  // GATHER-8, SKILL-13: the one the player picked. The Wooden one stands in for none.
  const tools = useMyTools(items);
  const used = inUse(activity.tool, tools);
  const hasTool = ownsAny(activity.tool, tools);
  const tool = (used && toolInfo(used.itemId)) ?? toolsOf(activity.tool)[0]!;
  // STAGE-7: the stage being played, which may be one already cleared.
  const stage = furthest && playedStage(furthest, pick);
  const cleared = !!stage && stage !== furthest;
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
  const disabled = moving || hasTool === null || !stats || blocked !== null;
  /** DS-20: the button still works, and says so in a pop-up. */
  const tired = !!stats && hasTool === true && blocked === null && stats.energy.current < tool.energyPerGo;
  /** ACT-15: Auto shows as working between goes too, so nothing flickers. */
  const working = moving || auto;

  const react = async (next: "success" | "failure") => {
    setPhase(next);
    setFrame(0);
    await wait(prefersCalm() ? CALM_MS : REACTION_MS);
    if (alive.current) {
      setPhase("idle");
      setFrame(0);
    }
  };

  const go = async () => {
    if (disabled) return;
    if (tired) return outOfEnergy(tool.energyPerGo);
    setMoving(true);
    setShown(null);
    setPhase("action");
    setFrame(0);
    try {
      const [answer] = await Promise.all([activity.act(cleared ? { world: stage.world, stage: stage.stage } : undefined), wait(prefersCalm() ? CALM_MS : MOTION_MS)]);
      if (!alive.current) return;
      if (answer.kind === "done") {
        onStats(answer.stats);
        const { finds } = answer;
        setShown({ finds });
        if (finds.length > 0) {
          setItems((now) =>
            finds.reduce(
              (list, found) =>
                list.some((i) => i.itemId === found.itemId)
                  ? list.map((i) => (i.itemId === found.itemId ? { ...i, quantity: i.quantity + found.quantity } : i))
                  : [...list, found],
              now ?? [],
            ),
          );
          // ACT-4: one toast for everything the go found.
          onToast?.(
            finds.length === 1
              ? { icon: itemIcon(finds[0]!.itemId), text: NAMES[finds[0]!.itemId]!, detail: `×${finds[0]!.quantity}` }
              : { text: listed(finds), finds: finds.map((f) => ({ icon: itemIcon(f.itemId), count: `×${f.quantity}` })) },
          );
          await react("success");
        } else {
          await react("failure");
        }
      } else if (answer.kind === "battle") {
        onStats(answer.stats);
        setAuto(false);
        setMoving(false);
        setPhase("idle");
        onBattle?.(answer.battle);
        return;
      } else {
        setAuto(false);
        setShown({ refused: answer.message });
        setPhase("failure");
        onRefresh();
        void readBag();
        await react("failure");
      }
      setMoving(false);
    } catch {
      if (alive.current) onOffline();
    }
  };

  // ACT-15: while Auto is on, the next go starts by itself, until something stops one.
  const next = useRef(go);
  next.current = go;
  useEffect(() => {
    if (!auto || moving || hasTool === null) return;
    if (blocked || tired) {
      setAuto(false);
      if (tired) outOfEnergy(tool.energyPerGo);
      return;
    }
    const timer = window.setTimeout(() => void next.current(), prefersCalm() ? CALM_AUTO_GAP_MS : AUTO_GAP_MS);
    return () => window.clearTimeout(timer);
  }, [auto, moving, hasTool, blocked, tired]);

  const finds = shown && "finds" in shown ? shown.finds : undefined;
  const spriteStyle = {
    backgroundImage: `url(/activity/${activity.skill}-sprites.png)`,
    backgroundPosition: `${(frame / 3) * 100}% ${(PHASE_ROW[phase] / 3) * 100}%`,
    backgroundSize: "400% 400%",
  };

  return (
    <div className="flex flex-col gap-3">
      <Hero>
      <div
        data-testid="activity-stage"
        className="relative flex h-[calc(env(safe-area-inset-top)+10.5rem)] shrink-0 items-end justify-center overflow-hidden rounded-b-[1.75rem] bg-peach-100 shadow-sm"
      >
        {/* ACT-1: the place's own scene, behind the character; its bottom shows, where the ground is. */}
        <img src={sceneSrc(activity.scene)} alt={activity.place.name} width={256} height={240} decoding="sync" className="absolute inset-0 h-full w-full object-cover object-bottom [image-rendering:pixelated]" />
        <div
          data-testid="activity-sprite"
          data-phase={phase}
          data-frame={frame + 1}
          role="img"
          aria-label={`${SKILL_NAME[activity.skill]} character ${phase}`}
          className={`relative h-40 w-40 bg-no-repeat [image-rendering:pixelated] ${phase === "idle" ? "activity-idle-breathe" : ""}`}
          style={spriteStyle}
        />
        {moving && !prefersCalm() && <img data-testid="motion" src={animIcon(activity.frames[frame]!)} alt="" className="sr-only" />}
      </div>
      </Hero>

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
                {harder > 0 && <span className="font-normal text-bark/70"> · {harder}% harder</span>}
              </span>
              <span className="tabular-nums text-bark/70">
                {cleared ? "Cleared" : `${stage.catches}/${stage.needed} ${activity.skill === "fishing" ? "catches" : "finds"}`}
              </span>
            </div>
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
          </div>
          <button type="button" aria-label="Forward a stage" disabled={working || !cleared} onClick={() => turn(1)} className={arrow}>
            <span aria-hidden="true">›</span>
          </button>
        </section>
      )}

      <section
        data-testid="skill-line"
        aria-label={`${SKILL_NAME[activity.skill]} progress`}
        className="rounded-xl bg-card px-3 py-2 shadow-sm ring-1 ring-bark/10"
      >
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
      </section>

      <div className="flex gap-2" aria-label="Activity actions">
        <button
          type="button"
          onClick={() => void go()}
          disabled={disabled || auto}
          aria-describedby={blocked && !moving ? "act-blocked" : undefined}
          className="flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center rounded-2xl bg-peach-600 px-4 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
        >
          <span className="text-lg">{working ? activity.busy : activity.button}</span>
          <span className="text-sm font-normal opacity-90">{tool.energyPerGo} energy{chance !== null && ` · ${chance}% chance`}</span>
        </button>
        {/* ACT-15: a go after another until it's tapped again or can't. */}
        <button
          type="button"
          aria-pressed={auto}
          onClick={() => setAuto((on) => !on)}
          disabled={!auto && (hasTool === null || !stats || blocked !== null)}
          className={`flex min-h-16 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-semibold shadow-sm disabled:border-stone-300 disabled:bg-stone-300 disabled:text-stone-600 ${auto ? "border-orchard bg-orchard text-white" : "border-peach-600 bg-card text-peach-600"}`}
        >
          <svg data-testid="auto-arrows" aria-hidden="true" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={auto ? "auto-turn" : ""}>
            <path d="M20 11a8 8 0 0 0-14.5-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15M20 20v-5h-5" />
          </svg>
          <span>Auto</span>
        </button>
      </div>

      {skill && stage && (
        <ChanceCard
          gather={activity.skill}
          level={skill.level}
          tool={used ? { name: NAMES[used.itemId]!, points: tool.bonus } : null}
          stage={stage}
          month={month}
          finds={finds}
        />
      )}

      <ToolCard kind={activity.tool} items={items} noTool={activity.noTool} open={toolPickerOpen} onOpen={setToolPickerOpen} onOffline={onOffline} />

      <div data-testid="carry" className="sr-only">
        <p>Tool: {used ? NAMES[used.itemId] : hasTool === false || blocked === "pick" ? "none" : "…"}</p>
        <p>In your bag: {inBag} {activity.bagWord}</p>
      </div>

      <div aria-live="polite" className="sr-only">
        {finds !== undefined && (
          <div data-testid="latest-find" role="status">
            {finds.map((f) => <img key={f.itemId} src={itemIcon(f.itemId)} alt="" />)}
            {finds.length === 0 ? activity.miss : finds.length === 1 ? activity.found(NAMES[finds[0]!.itemId]!, finds[0]!.quantity) : `${activity.skill === "fishing" ? "You caught" : "You found"} ${listed(finds)}!`}
          </div>
        )}
      </div>

      {shown && "refused" in shown && <p role="status" className="text-center text-sm font-semibold text-bark/80">{shown.refused}</p>}

      {blocked && !working && !(shown && "refused" in shown) && (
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
