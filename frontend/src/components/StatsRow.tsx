import type { PlayerStats, Stat } from "@shared/types";
import { type StatIcon, statIcon } from "../icons";

// Energy and health in the top bar, docs/specs/018-energy-health.md rule 2.

const LOOK: Record<StatIcon, { label: string; fill: string }> = {
  energy: { label: "Energy", fill: "bg-sky-500" },
  health: { label: "Health", fill: "bg-green-500" },
};

/** The fill's share of the bar, 0 to 100 (a maximum of 0 shows empty). */
export function fillPercent({ current, max }: Stat): number {
  return max > 0 ? Math.round((Math.min(current, max) / max) * 100) : 0;
}

function StatBar({ kind, stat }: { kind: StatIcon; stat: Stat }) {
  const { label, fill } = LOOK[kind];
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={stat.max}
      aria-valuenow={stat.current}
      aria-valuetext={`${stat.current} of ${stat.max}`}
      className="flex min-w-0 flex-1 items-center gap-1.5"
    >
      <img src={statIcon(kind)} alt="" width={20} height={20} className="h-5 w-5 shrink-0" />
      <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/30 ring-1 ring-black/10">
        <div data-testid={`${kind}-fill`} className={`h-full rounded-full ${fill}`} style={{ width: `${fillPercent(stat)}%` }} />
      </div>
      <span className="shrink-0 text-xs font-semibold tabular-nums">
        {stat.current}/{stat.max}
      </span>
    </div>
  );
}

export default function StatsRow({ stats }: { stats: PlayerStats }) {
  return (
    <div data-testid="stats-row" className="flex items-center gap-4 px-3 pb-2">
      <StatBar kind="energy" stat={stats.energy} />
      <StatBar kind="health" stat={stats.health} />
    </div>
  );
}
