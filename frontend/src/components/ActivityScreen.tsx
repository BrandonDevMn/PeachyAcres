import { balance } from "@shared/balance";
import { useEffect, useRef, useState } from "react";
import { ITEMS, type InventoryItem } from "@shared/items";
import { bestTool, toolsOf } from "@shared/tools";
import type { Battle, PlayerStats, SkillView, StageView } from "@shared/types";
import { SKILL_NAME } from "../skills";
import type { Activity } from "../activities";
import { getInventory } from "../api";
import { animIcon, itemIcon } from "../icons";
import type { Page } from "../menus";
import type { Toast } from "./Toasts";

export const FRAME_MS = 250;
export const MOTION_MS = 4 * FRAME_MS;
export const CALM_MS = 300;

const REACTION_MS = 700;
const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const prefersCalm = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Phase = "idle" | "action" | "success" | "failure";
type Shown = { found: InventoryItem | null } | { refused: string } | null;
const PHASE_ROW: Record<Phase, number> = { idle: 0, action: 1, success: 2, failure: 3 };

export default function ActivityScreen({
  activity,
  stats,
  items: known = null,
  skill,
  stage,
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
  /** docs/design/stages.md: how far this activity is this season; left out until it has been read. */
  stage?: StageView;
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

  // GATHER-8: the server uses the best one; this only shows it. The Wooden one stands in for none.
  const tiers = toolsOf(activity.tool);
  const owned = items && tiers.filter((t) => items.some((i) => i.itemId === t.itemId && i.quantity >= 1));
  const hasTool = owned && owned.length > 0;
  const tool = bestTool(activity.tool, owned?.map((t) => t.itemId) ?? []) ?? tiers[0]!;
  // SKILL-10: the skill's chance with the tool in use.
  const chance = skill ? Math.min(balance.skills.maxChance, skill.chance + (hasTool ? tool.bonus : 0)) : 0;
  const inBag = (items ?? [])
    .filter((i) => (activity.bag as readonly string[]).includes(i.itemId))
    .reduce((n, i) => n + i.quantity, 0);
  const energy = stats?.energy.current ?? 0;
  const blocked = hasTool === false ? "tool" : energy < tool.energyPerGo ? "energy" : null;
  const disabled = moving || hasTool === null || blocked !== null;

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
    setMoving(true);
    setShown(null);
    setPhase("action");
    setFrame(0);
    try {
      const [answer] = await Promise.all([activity.act(), wait(prefersCalm() ? CALM_MS : MOTION_MS)]);
      if (!alive.current) return;
      if (answer.kind === "done") {
        onStats(answer.stats);
        const found = answer.found;
        setShown({ found });
        if (found) {
          setItems((now) => {
            const list = now ?? [];
            return list.some((i) => i.itemId === found.itemId)
              ? list.map((i) => (i.itemId === found.itemId ? { ...i, quantity: i.quantity + found.quantity } : i))
              : [...list, found];
          });
          onToast?.({ icon: itemIcon(found.itemId), text: NAMES[found.itemId]!, detail: `×${found.quantity}` });
          await react("success");
        } else {
          await react("failure");
        }
      } else if (answer.kind === "battle") {
        onStats(answer.stats);
        setMoving(false);
        setPhase("idle");
        onBattle?.(answer.battle);
        return;
      } else {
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

  const found = shown && "found" in shown ? shown.found : undefined;
  const spriteStyle = {
    backgroundImage: `url(/activity/${activity.skill}-sprites.png)`,
    backgroundPosition: `${(frame / 3) * 100}% ${(PHASE_ROW[phase] / 3) * 100}%`,
    backgroundSize: "400% 400%",
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        data-testid="activity-stage"
        className="relative flex h-40 shrink-0 items-end justify-center overflow-hidden rounded-2xl bg-card bg-cover bg-center shadow-sm ring-1 ring-bark/10"
        style={{ backgroundImage: `url(/activity/${activity.skill}-stage.png)` }}
      >
        <div
          data-testid="activity-sprite"
          data-phase={phase}
          data-frame={frame + 1}
          role="img"
          aria-label={`${SKILL_NAME[activity.skill]} character ${phase}`}
          className={`h-40 w-40 bg-no-repeat [image-rendering:pixelated] ${phase === "idle" ? "activity-idle-breathe" : ""}`}
          style={spriteStyle}
        />
        {moving && !prefersCalm() && <img data-testid="motion" src={animIcon(activity.frames[frame]!)} alt="" className="sr-only" />}
      </div>

      {stage && (
        // STAGE-5: the stage and the way to the next one.
        <section data-testid="stage-line" aria-label="Stage" className="rounded-xl bg-card px-3 py-2 shadow-sm ring-1 ring-bark/10">
          <div className="mb-1 flex items-center justify-between text-sm font-semibold">
            <span>
              Stage {stage.world}-{stage.stage}
            </span>
            <span className="tabular-nums text-bark/70">
              {stage.catches}/{stage.needed} {activity.skill === "fishing" ? "catches" : "finds"}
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
        </section>
      )}

      <section
        data-testid="skill-line"
        aria-label={`${SKILL_NAME[activity.skill]} progress`}
        className="rounded-xl bg-card px-3 py-2 shadow-sm ring-1 ring-bark/10"
      >
          <div className="mb-1 flex items-center justify-between text-sm font-semibold">
            <span>{SKILL_NAME[activity.skill]} Lv {skill?.level ?? "—"} · </span>
            <span className="tabular-nums text-bark/70">{chance}%</span>
          </div>
          <div
            role="progressbar"
            aria-label={`${SKILL_NAME[activity.skill]} skill progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={chance}
            className="h-2 overflow-hidden rounded-full bg-peach-100"
          >
            <div className="h-full rounded-full bg-orchard transition-[width]" style={{ width: `${chance}%` }} />
          </div>
      </section>

      <div className="grid grid-cols-2 gap-2" aria-label="Activity actions">
        <button
          type="button"
          onClick={() => void go()}
          disabled={disabled}
          aria-describedby={blocked && !moving ? "act-blocked" : undefined}
          className="col-span-2 flex min-h-16 flex-col items-center justify-center rounded-2xl bg-peach-600 px-4 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
        >
          <span className="text-lg">{moving ? activity.busy : activity.button}</span>
          <span className="text-sm font-normal opacity-90">{tool.energyPerGo} energy</span>
        </button>
      </div>

      <section aria-labelledby="equipped-tool-title">
        <h2 id="equipped-tool-title" className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-bark/60">Currently using</h2>
        <button
          type="button"
          onClick={() => setToolPickerOpen(true)}
          className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-card p-3 text-left shadow-sm ring-1 ring-bark/10 active:bg-peach-100"
        >
          <img src={itemIcon(tool.itemId)} alt="" width={48} height={48} className="h-12 w-12 rounded-xl bg-peach-100 p-1" />
          <span className="min-w-0 flex-1">
            <span className="block font-rounded text-lg font-bold">{hasTool ? NAMES[tool.itemId] : `No ${activity.toolName.toLowerCase()}`}</span>
            <span className="block text-sm text-bark/65">Tap to see your tools</span>
          </span>
          <span aria-hidden="true" className="text-2xl text-peach-600">›</span>
        </button>
      </section>

      <div data-testid="carry" className="sr-only">
        <p>Tool: {hasTool ? NAMES[tool.itemId] : hasTool === false ? "none" : "…"}</p>
        <p>In your bag: {inBag} {activity.bagWord}</p>
      </div>

      <div aria-live="polite" className="sr-only">
        {found !== undefined && (
          <div data-testid="latest-find" role="status">
            {found ? <><img src={itemIcon(found.itemId)} alt="" />{activity.found(NAMES[found.itemId]!, found.quantity)}</> : activity.miss}
          </div>
        )}
      </div>

      {shown && "refused" in shown && <p role="status" className="text-center text-sm font-semibold text-bark/80">{shown.refused}</p>}

      {blocked && !moving && !(shown && "refused" in shown) && (
        <div className="flex flex-col items-center gap-2 text-center">
          <p id="act-blocked" className="text-sm text-bark/80">
            {blocked === "tool" ? activity.noTool : activity.tooTired}
          </p>
          {onGo && (
            <button
              type="button"
              onClick={() => onGo(blocked === "tool" ? activity.giver.page : "farm")}
              className="min-h-11 min-w-11 rounded-xl border-2 border-peach-600 px-5 font-semibold text-peach-600"
            >
              {blocked === "tool" ? activity.giver.label : "Go to your farm"}
            </button>
          )}
        </div>
      )}

      {toolPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bark/45 p-6" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setToolPickerOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="tool-picker-title" className="w-full max-w-sm rounded-3xl bg-cream p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="tool-picker-title" className="font-rounded text-xl font-bold">Your tools</h2>
              <button type="button" aria-label="Close tool picker" onClick={() => setToolPickerOpen(false)} className="min-h-11 min-w-11 rounded-full text-2xl text-peach-600 active:bg-peach-100">×</button>
            </div>
            {hasTool ? (
              <ul aria-label="Your tools" className="flex flex-col gap-2">
                {owned.map((t) => (
                  <li key={t.itemId} className={`flex min-h-16 items-center gap-3 rounded-2xl bg-card p-3 shadow-sm ${t === tool ? "ring-2 ring-peach-600" : "ring-1 ring-bark/10"}`}>
                    <img src={itemIcon(t.itemId)} alt="" width={48} height={48} className="h-12 w-12 rounded-xl bg-peach-100 p-1" />
                    <span className="flex-1 font-semibold">{NAMES[t.itemId]}</span>
                    {t === tool && <span className="font-semibold text-orchard">In use</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{activity.noTool}</p>
            )}
            <p className="mt-3 text-center text-sm text-bark/65">Your best one is always used.</p>
          </div>
        </div>
      )}
    </div>
  );
}
