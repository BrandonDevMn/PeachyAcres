import { balance } from "@shared/balance";
import type { Boss } from "@shared/bosses";
import { monsterStats } from "@shared/combat";
import { type InventoryItem, itemName } from "@shared/items";
import { stageName } from "@shared/stages";
import { pickOne, toolInfo } from "@shared/tools";
import type { Battle, BattleEvent, PlayerStats } from "@shared/types";
import { useState } from "react";
import { startBossFight } from "../api";
import { withEnergy } from "../energy";
import { enemyIcon } from "../icons";
import type { Page } from "../menus";
import { inUse, ownsAny, useMyTools } from "../myTools";
import ToolCard, { NO_ARMOR } from "./ToolCard";

// ACT-16: the boss of a stage of the mine (docs/design/mine-bosses.md), and the way into the fight. The server decides.

const NO_SWORD = "You need a sword. Marnie Trinkett gives your first one free.";
const START_ENERGY = balance.delving.startEnergy;
const outlined = "min-h-11 min-w-11 rounded-xl border-2 border-peach-600 px-5 font-semibold text-peach-600";

export default function BossCard({
  boss,
  state,
  needed,
  stats,
  items,
  waiting,
  onBattle,
  onStats,
  onRefresh,
  onGo,
  onOffline,
}: {
  boss: Boss;
  /** Not here yet, in the way, or fought again on a cleared stage. */
  state: "soon" | "waiting" | "again";
  /** The finds that bring it. */
  needed: number;
  stats: PlayerStats | undefined;
  items: InventoryItem[] | null;
  /** A go or Auto is under way. */
  waiting: boolean;
  onBattle: (battle: Battle, events: BattleEvent[]) => void;
  onStats: (stats: PlayerStats) => void;
  onRefresh: () => void;
  onGo?: (page: Page) => void;
  onOffline: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [pickingTool, setPickingTool] = useState(false);
  const tools = useMyTools(items);
  const { stage } = balance.bosses[boss.id];
  const next = stageName(stage + 1);

  if (state === "soon") {
    return (
      <section aria-label="Boss" className="flex items-center gap-3 rounded-xl bg-card p-3 shadow-sm ring-1 ring-bark/10">
        <img src={enemyIcon(`${boss.id}-1`)} alt="" width={48} height={48} className="h-14 w-14 shrink-0 rounded-xl bg-peach-100 p-1" />
        <p className="text-sm text-bark/80">
          <span className="block font-semibold text-bark">{boss.name} guards stage {next}</span>
          Shows up after {needed} finds here.
        </p>
      </section>
    );
  }

  const m = monsterStats(boss.id, stage);
  const sword = inUse("sword", tools);
  const hasSword = ownsAny("sword", tools);
  const cost = (sword && toolInfo(sword.itemId)?.energyPerGo) || 0;
  const blocked = hasSword === false ? NO_SWORD : hasSword && !sword ? pickOne("sword") : null;
  const fight = async () => {
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await startBossFight(boss.id);
      if (answer.kind === "done") {
        onStats(answer.answer.stats);
        return onBattle(answer.answer.battle, answer.answer.events);
      }
      setRefusal(answer.message);
      onRefresh();
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <section aria-label="Boss" className="flex flex-col gap-3 rounded-xl bg-card p-3 shadow-sm ring-2 ring-peach-600">
      <div className="flex items-center gap-3">
        <img src={enemyIcon(`${boss.id}-1`)} alt="" width={96} height={96} className="h-24 w-24 shrink-0 rounded-xl bg-peach-100" />
        <div className="min-w-0 text-sm text-bark/80">
          <h2 className="font-rounded text-lg leading-tight font-bold text-bark">{boss.name}</h2>
          <p className="font-semibold text-bark">{state === "waiting" ? `Blocks the way to stage ${next}` : "Ready for a rematch"}</p>
          <p>
            {m.health} health · Initiative {m.initiative}
          </p>
          <p>
            Offense {m.offense} · Defense {m.defense}
          </p>
          <p>Drops: {itemName(boss.drop)}</p>
        </div>
      </div>
      <button
        type="button"
        disabled={busy || waiting || hasSword === null || !stats || blocked !== null}
        aria-describedby={blocked ? "boss-blocked" : undefined}
        onClick={withEnergy(stats?.energy.current, START_ENERGY + cost, fight)}
        className="flex min-h-16 w-full flex-col items-center justify-center rounded-2xl bg-peach-600 px-4 font-semibold text-white shadow-sm active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
      >
        <span className="text-lg">Fight</span>
        <span className="text-sm font-normal opacity-90">{cost ? `${START_ENERGY} energy, then ${cost} an attack` : `Fight ${boss.name}`}</span>
      </button>
      {(refusal ?? blocked) && (
        <div className="flex flex-col items-center gap-2 text-center">
          <p id="boss-blocked" role={refusal ? "status" : undefined} className="text-sm text-bark/80">
            {refusal ?? blocked}
          </p>
          {blocked === NO_SWORD && onGo && (
            <button type="button" onClick={() => onGo("marnie")} className={outlined}>
              Visit Marnie
            </button>
          )}
          {blocked && blocked !== NO_SWORD && (
            <button type="button" onClick={() => setPickingTool(true)} className={outlined}>
              Your swords
            </button>
          )}
        </div>
      )}
      <ToolCard kind="sword" items={items} noTool={NO_SWORD} open={pickingTool} onOpen={setPickingTool} onOffline={onOffline} />
      <ToolCard kind="armor" items={items} noTool={NO_ARMOR} onOffline={onOffline} />
    </section>
  );
}
