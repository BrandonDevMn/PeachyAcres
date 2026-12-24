import { DUNGEON, isStrong, monsterHealth } from "@shared/delving";
import type { InventoryItem } from "@shared/items";
import { stageName } from "@shared/stages";
import { pickOne, toolInfo } from "@shared/tools";
import type { Battle, BattleEvent, DelvingResponse, PlayerStats, SkillView } from "@shared/types";
import { useEffect, useState } from "react";
import { getDelving, getInventory, startDelve } from "../api";
import { withEnergy } from "../energy";
import { ENEMIES, enemyIcon } from "../icons";
import { known, remember } from "../known";
import type { Page } from "../menus";
import { inUse, ownsAny, useMyTools } from "../myTools";
import { ENEMY_NAMES } from "./BattleScreen";
import { balance } from "@shared/balance";
import { monsterStats } from "@shared/combat";
import ToolCard, { NO_ARMOR } from "./ToolCard";

// Delving, docs/ux/delving.md (DELVEUI): the dungeon, the level, what waits there and the way into a fight.
// The server picks the monster and keeps the levels (docs/design/delving.md).

const NO_SWORD = "You need a sword. Marnie Trinkett gives your first one free.";
const START_ENERGY = balance.delving.startEnergy;
/** COMBAT-17: the same for every monster that has the same stats; each on its own line once they differ. */
export const statLines = (level: number) => {
  const all = ENEMIES.map((id) => {
    const m = monsterStats(id, level);
    return `Offense ${m.offense} · Defense ${m.defense} · Initiative ${m.initiative}${m.armor ? ` · Armor ${m.armor}` : ""}`;
  });
  return new Set(all).size === 1 ? all[0]! : ENEMIES.map((id, i) => `${ENEMY_NAMES[id]}: ${all[i]}`).join(". ");
};
const arrow = "flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-peach-100 text-2xl font-bold text-peach-600 active:opacity-70 disabled:opacity-40";
const outlined = "min-h-11 min-w-11 rounded-xl border-2 border-peach-600 px-5 font-semibold text-peach-600";

export default function DelvingScreen({
  stats,
  items: bag = null,
  skill,
  pick,
  onPick,
  onItems,
  onBattle,
  onStats,
  onGo,
  onOffline,
}: {
  stats: PlayerStats | undefined;
  items?: InventoryItem[] | null;
  skill?: SkillView;
  /** DELVEUI-2: a cleared level picked with back and forward; none is the deepest. */
  pick?: number;
  onPick: (pick: number | undefined) => void;
  onItems?: (items: InventoryItem[]) => void;
  /** COMBAT-15: with who went first, and what the monster did if it did. */
  onBattle: (battle: Battle, events: BattleEvent[]) => void;
  onStats: (stats: PlayerStats) => void;
  onGo?: (page: Page) => void;
  onOffline: () => void;
}) {
  const [deepest, setDeepest] = useState<number | null>(known<DelvingResponse>("delving")?.deepest ?? null);
  const [items, setItems] = useState(bag);
  const [fresh, setFresh] = useState(false); // DS-15
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [pickingTool, setPickingTool] = useState(false);
  const tools = useMyTools(items);

  const read = async () => {
    const [d, i] = await Promise.all([getDelving(), getInventory()]);
    setDeepest(remember("delving", d).deepest);
    setItems(i);
    onItems?.(i);
    setFresh(true);
  };
  useEffect(() => {
    read().catch(onOffline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (deepest === null) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Lighting a lantern…
      </p>
    );
  }

  const cleared = pick !== undefined && pick < deepest;
  const level = cleared ? pick : deepest;
  const strong = isStrong(level);
  const sword = inUse("sword", tools);
  const hasSword = ownsAny("sword", tools);
  const cost = (sword && toolInfo(sword.itemId)?.energyPerGo) || 0;
  const blocked = hasSword === false ? NO_SWORD : hasSword && !sword ? pickOne("sword") : null;
  const turn = (by: 1 | -1) => onPick(level + by < deepest ? level + by : undefined);

  const delve = async () => {
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await startDelve(cleared ? level : undefined);
      if (answer.kind === "done") {
        onStats(answer.answer.stats);
        return onBattle(answer.answer.battle, answer.answer.events);
      }
      setRefusal(answer.message);
      await read(); // something changed elsewhere: show what's really there
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <section data-testid="level-line" aria-label="Level" className="flex items-center gap-2 rounded-xl bg-card p-2 shadow-sm ring-1 ring-bark/10">
        <button type="button" aria-label="Back a level" disabled={busy || level === 1} onClick={() => turn(-1)} className={arrow}>
          <span aria-hidden="true">‹</span>
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 font-semibold">
          <span>Level {stageName(level)}</span>
          <span className="text-sm text-bark/70">{cleared ? "Cleared" : "Your deepest"}</span>
        </div>
        <button type="button" aria-label="Forward a level" disabled={busy || !cleared} onClick={() => turn(1)} className={arrow}>
          <span aria-hidden="true">›</span>
        </button>
      </section>

      {skill && (
        <section aria-label="Combat progress" className="rounded-xl bg-card px-3 py-2 shadow-sm ring-1 ring-bark/10">
          <div className="mb-1 flex items-center justify-between text-sm font-semibold">
            <span>Combat Lv {skill.level}</span>
            <span className="tabular-nums text-bark/70">
              {skill.xp}/{skill.xpToNext} XP
            </span>
          </div>
          <div role="progressbar" aria-label="Combat skill progress" aria-valuemin={0} aria-valuemax={skill.xpToNext} aria-valuenow={skill.xp} className="h-2 overflow-hidden rounded-full bg-peach-100">
            <div className="h-full rounded-full bg-orchard" style={{ width: `${(skill.xp / skill.xpToNext) * 100}%` }} />
          </div>
        </section>
      )}

      <button
        type="button"
        disabled={busy || !fresh || hasSword === null || !stats || blocked !== null}
        aria-describedby={blocked ? "delve-blocked" : undefined}
        // DELVEUI-4: the start, and one Attack.
        onClick={withEnergy(stats?.energy.current, START_ENERGY + cost, delve)}
        className="flex min-h-16 w-full flex-col items-center justify-center rounded-2xl bg-peach-600 px-4 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
      >
        <span className="text-lg">Delve</span>
        <span className="text-sm font-normal opacity-90">{cost ? `${START_ENERGY} energy, then ${cost} an attack` : "Fight what waits below"}</span>
      </button>
      {(refusal ?? blocked) && (
        <div className="flex flex-col items-center gap-2 text-center">
          <p id="delve-blocked" role={refusal ? "status" : undefined} className="text-sm text-bark/80">
            {refusal ?? blocked}
          </p>
          {blocked === NO_SWORD && onGo && (
            <button type="button" onClick={() => onGo("marnie")} className={outlined}>
              Visit Marnie
            </button>
          )}
          {blocked && blocked !== NO_SWORD && (
            <button type="button" onClick={() => setPickingTool(true)} className={outlined}>
              Your tools
            </button>
          )}
        </div>
      )}

      <section aria-label="What waits here" className="rounded-xl bg-card p-3 shadow-sm ring-1 ring-bark/10">
        <h2 className="text-sm font-semibold">{strong ? "A stronger monster waits here" : "One of these waits here"}</h2>
        <p className="text-sm text-bark/70">
          Lvl {level} · {monsterHealth(level)} health
        </p>
        <p className="text-sm text-bark/70">{statLines(level)}</p>
        <ul className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
          {ENEMIES.map((id) => (
            <li key={id} className="flex flex-col items-center gap-1">
              <img src={enemyIcon(`${id}-1`)} alt="" width={48} height={48} className="h-14 w-14 rounded-xl bg-peach-100 p-1" />
              {ENEMY_NAMES[id]}
            </li>
          ))}
        </ul>
      </section>

      <ToolCard kind="sword" items={items} noTool={NO_SWORD} open={pickingTool} onOpen={setPickingTool} onOffline={onOffline} />
      <ToolCard kind="armor" items={items} noTool={NO_ARMOR} onOffline={onOffline} />
    </div>
  );
}
