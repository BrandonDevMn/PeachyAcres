import { useEffect, useRef, useState } from "react";
import { ITEMS, type InventoryItem } from "@shared/items";
import type { PlayerStats } from "@shared/types";
import type { Activity } from "../activities";
import { getInventory } from "../api";
import { itemIcon, sceneSrc } from "../icons";

// A pond or a tunnel, docs/specs/020-fishing.md, 021-seasonal-ponds.md and 025-mining.md. The
// scene fills the top half; one press costs 10 energy; the tool moves once (a rod cast or a
// pickaxe swing, about a second), then only the result shows. No dice and no roll numbers on
// screen (user, 2026-12-18: the dice made players dizzy).

/** Energy one go costs (the server decides; this only greys out the button early). */
export const ACT_ENERGY = 10;
/** How long the cast or swing lasts before the result shows. */
export const MOTION_MS = 1000;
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
  onStats,
  onRefresh,
  onOffline,
}: {
  activity: Activity;
  stats: PlayerStats | undefined;
  /** New energy and health after a go (the top bar shows them). */
  onStats: (stats: PlayerStats) => void;
  /** Re-read the character after the server refused, so the top bar matches it. */
  onRefresh: () => void;
  onOffline: () => void;
}) {
  const [hasTool, setHasTool] = useState<boolean | null>(null);
  const [moving, setMoving] = useState(false);
  const [shown, setShown] = useState<Shown>(null);
  const alive = useRef(true);

  const checkTool = () =>
    getInventory()
      .then((items) => alive.current && setHasTool(items.some((i) => i.itemId === activity.tool && i.quantity >= 1)))
      .catch(() => alive.current && onOffline());

  useEffect(() => {
    alive.current = true;
    void checkTool();
    return () => {
      // Leaving mid-go: it still counts, but nothing is shown.
      alive.current = false;
    };
  }, []);

  const energy = stats?.energy.current ?? 0;
  const blocked = hasTool === false ? activity.noTool : energy < ACT_ENERGY ? activity.tooTired : null;
  const disabled = moving || hasTool === null || blocked !== null;

  const go = async () => {
    if (disabled) return;
    setMoving(true);
    setShown(null);
    try {
      const [answer] = await Promise.all([activity.act(), wait(prefersCalm() ? CALM_MS : MOTION_MS)]);
      if (!alive.current) return;
      if (answer.kind === "done") {
        onStats(answer.stats);
        setShown({ found: answer.found });
      } else {
        setShown({ refused: answer.message });
        onRefresh();
        void checkTool();
      }
      setMoving(false);
    } catch {
      if (alive.current) onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* The scene fills about the top half of the screen; frame 2 blinks in for gentle motion. */}
      <div data-testid="scene" className="relative h-[40vh] min-h-48 overflow-hidden rounded-2xl bg-sky-200 shadow-sm ring-1 ring-peach-100">
        <img src={sceneSrc(activity.scenes[0])} alt={activity.place.name} className="absolute inset-0 h-full w-full object-cover" />
        <img src={sceneSrc(activity.scenes[1])} alt="" data-testid="scene-frame-2" className="pond-ripple absolute inset-0 h-full w-full object-cover" />
      </div>

      <div className="flex min-h-28 flex-col items-center justify-center gap-1 text-center">
        {moving ? (
          <img
            data-testid="motion"
            src={itemIcon(activity.tool)}
            alt=""
            width={72}
            height={72}
            className={`h-18 w-18 ${activity.motion === "cast" ? "rod-cast" : "pick-swing"}`}
          />
        ) : shown && "found" in shown ? (
          <div role="status" className="result-in flex flex-col items-center gap-1">
            {shown.found ? (
              <p className="flex items-center gap-2 text-lg font-bold">
                <img src={itemIcon(shown.found.itemId)} alt="" width={48} height={48} className="h-12 w-12" />
                {activity.found(NAMES[shown.found.itemId]!)}
              </p>
            ) : (
              <p className="text-lg font-semibold text-stone-700">{activity.miss}</p>
            )}
          </div>
        ) : shown && "refused" in shown ? (
          <p role="status" className="font-semibold text-stone-700">{shown.refused}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => void go()}
        disabled={disabled}
        aria-describedby={blocked && !moving ? "act-blocked" : undefined}
        className="flex min-h-11 w-full flex-col items-center rounded-xl bg-peach-600 px-6 py-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
      >
        <span className="text-lg">{moving ? activity.busy : activity.button}</span>
        <span className="text-xs font-normal opacity-90">10 energy</span>
      </button>
      {blocked && !moving && !(shown && "refused" in shown) && (
        <p id="act-blocked" className="text-center text-sm text-stone-600">
          {blocked}
        </p>
      )}
    </div>
  );
}
