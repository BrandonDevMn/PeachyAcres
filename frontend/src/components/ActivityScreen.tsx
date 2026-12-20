import { balance } from "@shared/balance";
import { useEffect, useRef, useState } from "react";
import { ITEMS, type InventoryItem } from "@shared/items";
import type { Battle, PlayerStats, SkillView } from "@shared/types";
import { SKILL_NAME } from "../skills";
import type { Activity } from "../activities";
import { getInventory } from "../api";
import { animIcon, itemIcon, sceneSrc } from "../icons";
import type { Page } from "../menus";
import type { Toast } from "./Toasts";

// A pond or a tunnel, docs/design/gathering.md, 021-seasonal-ponds.md and 025-mining.md, laid out
// by docs/ux/action-screens.md(button right under the banner): the scene on top with the cast or swing playing on it, the latest
// find, what you carry, and one steady button. No dice and no roll numbers on screen (user,
// 2026-12-18: the dice made players dizzy).

/** Energy one go costs (the server decides; this only greys out the button early). */
export const ACT_ENERGY = balance.gathering.energyPerGo;
/** How long each animation frame shows (DS-9). */
export const FRAME_MS = 250;
/** How long the cast or swing lasts before the result shows: four frames. */
export const MOTION_MS = 4 * FRAME_MS;
/** With Reduce Motion: no movement, a short pause and a fade. */
export const CALM_MS = 300;

const prefersCalm = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

type Shown = { found: InventoryItem | null } | { refused: string } | null;

export default function ActivityScreen({
  activity,
  stats,
  items: known = null,
  skill,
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
  /** The Bag as the game last read it, shown at once and then refreshed (bug 2026-12-19). */
  items?: InventoryItem[] | null;
  /** docs/design/skills.md: the activity's skill, for "Mining Lv 3 · 51%". */
  skill?: SkillView;
  /** The Bag after a read or a find, so the rest of the game keeps up. */
  onItems?: (items: InventoryItem[]) => void;
  /** New energy and health after a go (the top bar shows them). */
  onStats: (stats: PlayerStats) => void;
  /** Re-read the character after the server refused, so the top bar matches it. */
  onRefresh: () => void;
  onOffline: () => void;
  /** docs/ux/action-screens.md: the help buttons go to the farm or the tool's giver. */
  onGo?: (page: Page) => void;
  /** docs/ux/action-screens.md: a find also shows as a toast. */
  onToast?: (toast: Toast) => void;
  /** docs/design/combat.md: a d20 of 1 started a battle instead of a find. */
  onBattle?: (battle: Battle) => void;
}) {
  const [items, setItems] = useState<InventoryItem[] | null>(known);
  const [moving, setMoving] = useState(false);
  // Which frame of the animation shows; null with Reduce Motion (DS-12).
  const [frame, setFrame] = useState<number | null>(null);
  const [shown, setShown] = useState<Shown>(null);
  const alive = useRef(true);

  const readBag = () =>
    getInventory()
      .then((list) => alive.current && setItems(list))
      .catch(() => alive.current && onOffline());

  useEffect(() => {
    alive.current = true;
    void readBag();
    return () => {
      // Leaving mid-go: it still counts, but nothing is shown.
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (items) onItems?.(items);
  }, [items]);

  const hasTool = items === null ? null : items.some((i) => i.itemId === activity.tool && i.quantity >= 1);
  const inBag = (items ?? []).filter((i) => (activity.bag as readonly string[]).includes(i.itemId)).reduce((n, i) => n + i.quantity, 0);
  const energy = stats?.energy.current ?? 0;
  const left = Math.floor(energy / ACT_ENERGY);
  const blocked = hasTool === false ? "tool" : energy < ACT_ENERGY ? "energy" : null;
  const disabled = moving || hasTool === null || blocked !== null;

  const go = async () => {
    if (disabled) return;
    setMoving(true);
    // docs/ux/design-system.md: the last find stays, dimmed, until the new one replaces it.
    const calm = prefersCalm();
    // docs/ux/design-system.md: the frames play in order, FRAME_MS each, then the last one holds.
    let timer: number | undefined;
    if (!calm) {
      setFrame(0);
      let next = 0;
      timer = window.setInterval(() => {
        next = Math.min(next + 1, activity.frames.length - 1);
        if (alive.current) setFrame(next);
      }, FRAME_MS);
    }
    try {
      const [answer] = await Promise.all([activity.act(), wait(calm ? CALM_MS : MOTION_MS)]).finally(() => {
        window.clearInterval(timer);
        setFrame(null);
      });
      if (!alive.current) return;
      if (answer.kind === "done") {
        onStats(answer.stats);
        setShown({ found: answer.found });
        const found = answer.found;
        if (found) {
          // One more in the bag (rule 3); the server already saved it.
          setItems((now) => {
            const list = now ?? [];
            return list.some((i) => i.itemId === found.itemId)
              ? list.map((i) => (i.itemId === found.itemId ? { ...i, quantity: i.quantity + 1 } : i))
              : [...list, { itemId: found.itemId, quantity: 1 }];
          });
          onToast?.({ icon: itemIcon(found.itemId), text: `+1 ${NAMES[found.itemId]}` });
        }
      } else if (answer.kind === "battle") {
        onStats(answer.stats);
        setMoving(false);
        onBattle?.(answer.battle);
        return;
      } else {
        setShown({ refused: answer.message });
        onRefresh();
        void readBag();
      }
      setMoving(false);
    } catch {
      if (alive.current) onOffline();
    }
  };

  const found = shown && "found" in shown ? shown.found : undefined;
  const seasonal = found ? found.itemId === activity.seasonal : false;

  return (
    <div className="flex flex-col gap-3">
      {/* Rule 1, as a 120 pt banner (spec 052 rule 8); the cast or swing plays on it, lower left. */}
      <div data-testid="scene" className="relative h-[120px] shrink-0 overflow-hidden rounded-2xl bg-sky-200 shadow-sm ring-1 ring-peach-100">
        <img src={sceneSrc(activity.scenes[0])} alt={activity.place.name} className="absolute inset-0 h-full w-full object-cover" />
        <img src={sceneSrc(activity.scenes[1])} alt="" data-testid="scene-frame-2" className="pond-ripple absolute inset-0 h-full w-full object-cover" />
        {moving && frame !== null && (
          <span className="absolute bottom-2 left-2 flex h-24 w-24 items-center justify-center rounded-full bg-card/85 shadow-md">
            <img
              data-testid="motion"
              data-frame={frame + 1}
              src={animIcon(activity.frames[frame]!)}
              alt=""
              width={80}
              height={80}
              className="h-20 w-20"
            />
          </span>
        )}
      </div>

      {/* Rule 4: one steady button. */}
      <button
        type="button"
        onClick={() => void go()}
        disabled={disabled}
        aria-describedby={blocked && !moving ? "act-blocked" : undefined}
        className="flex h-16 min-h-11 w-full flex-col items-center justify-center rounded-2xl bg-peach-600 px-6 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
      >
        <span className="text-xl">{moving ? activity.busy : activity.button}</span>
        <span className="text-sm font-normal opacity-90">Costs {ACT_ENERGY} energy</span>
      </button>
      <p className="text-center text-sm text-bark/70">
        {left} {activity.goes} left today
        {skill && (
          // docs/design/skills.md: the skill's level and chance.
          <span data-testid="skill-line">
            {" · "}
            {SKILL_NAME[skill.skill]} Lv {skill.level} · {skill.chance}%
          </span>
        )}
      </p>

      {/* Rule 2: the latest find, once there has been a go. */}
      <div className="min-h-20">
        {found !== undefined && (
          <div
            role="status"
            data-testid="latest-find"
            className={`flex min-h-20 items-center gap-3 rounded-2xl bg-card p-3 shadow-sm transition-opacity ${moving ? "opacity-50" : "result-in"} ${seasonal && !moving ? "find-glow ring-2 ring-orchard" : ""}`}
          >
            {found ? (
              <>
                <img src={itemIcon(found.itemId)} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100" />
                <span className="flex flex-col">
                  <span className="text-sm text-bark/70">Latest find</span>
                  <span className="font-rounded text-xl font-bold">
                    {NAMES[found.itemId]} ×1
                  </span>
                  <span className="sr-only">{activity.found(NAMES[found.itemId]!)}</span>
                  {seasonal && <span className="font-semibold text-orchard">Seasonal find!</span>}
                </span>
              </>
            ) : (
              <p className="w-full text-center text-lg font-semibold text-bark/80">{activity.miss}</p>
            )}
          </div>
        )}
        {shown && "refused" in shown && (
          <p role="status" className="flex min-h-20 items-center justify-center text-center font-semibold text-bark/80">
            {shown.refused}
          </p>
        )}
      </div>

      {/* Rule 3: what you carry. */}
      <div data-testid="carry" className="text-sm text-bark/80">
        <p>Tool: {hasTool ? activity.toolName : hasTool === false ? "none" : "…"}</p>
        <p>
          In your bag: {inBag} {activity.bagWord}
        </p>
      </div>

      {/* Rule 5: why you can't, and where to go. */}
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
    </div>
  );
}
