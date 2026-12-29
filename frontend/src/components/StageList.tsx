import { bossAt } from "@shared/bosses";
import { chanceOf, findsAt, harderBy } from "@shared/chance";
import { itemName } from "@shared/items";
import { stageAt, stageName } from "@shared/stages";
import type { DiceSkill } from "@shared/types";
import { useEffect, useRef } from "react";
import { enemyIcon, itemIcon } from "../icons";
import Odds from "./Odds";
import Sheet, { sheetBody, sheetList } from "./Sheet";

/** ACT-18: every stage reached, what's there and how good the chance is now. A tap goes to one. */
export default function StageList({
  skill,
  furthest,
  playing,
  chance,
  fortune,
  onPick,
  onClosed,
}: {
  skill: DiceSkill;
  /** The number of the furthest stage. */
  furthest: number;
  playing: number;
  /** The level and the points on it before a stage takes any off; null until they're known. */
  chance: { level: number; points: number } | null;
  /** MAGIC-4: the tool's. */
  fortune: number;
  onPick: (stage: number) => void;
  onClosed: () => void;
}) {
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // In braces: newer browsers answer with a promise, which React would take for a cleanup.
    void here.current?.scrollIntoView?.({ block: "center" });
  }, []);
  return (
    <Sheet labelledBy="stages-title" onClosed={onClosed}>
      {(close) => (
        <div className={sheetBody}>
          <h2 id="stages-title" className="font-rounded text-xl font-bold">
            Stages
          </h2>
          <ul className={sheetList}>
            {Array.from({ length: furthest }, (_, i) => furthest - i).map((n) => {
              const at = stageAt(n);
              const boss = skill === "mining" ? bossAt(n) : null;
              const now = n === playing;
              const finds = findsAt(skill, at, fortune)
                .filter((f) => f.percent > 0)
                .sort((a, b) => b.percent - a.percent);
              return (
                <li key={n}>
                  <button
                    ref={now ? here : undefined}
                    type="button"
                    aria-current={now || undefined}
                    onClick={() => {
                      onPick(n);
                      close();
                    }}
                    className={`flex min-h-11 w-full flex-col gap-1 rounded-xl p-2 text-left active:opacity-70 ${now ? "bg-peach-100 ring-2 ring-peach-600" : "bg-card ring-1 ring-bark/10"}`}
                  >
                    <span className="flex w-full items-center justify-between gap-2 text-sm">
                      <span className="font-semibold">
                        Stage {stageName(n)}
                        {now && <span className="font-normal text-bark/70"> · You're here</span>}
                      </span>
                      {boss ? (
                        <span className="text-bark/80">{n === furthest ? "Blocks the way" : "Beaten"}</span>
                      ) : (
                        chance && <Odds chance={chanceOf(chance.level, chance.points - harderBy(at))} className="text-bark/80" />
                      )}
                    </span>
                    {boss ? (
                      <span className="flex items-center gap-2 text-sm">
                        <img src={enemyIcon(`${boss.id}-1`)} alt="" width={32} height={32} className="h-8 w-8" />
                        {boss.name}
                      </span>
                    ) : (
                      <span className="flex flex-wrap gap-x-2.5 gap-y-1">
                        {finds.map((f) => (
                          <span key={f.itemId} className="flex items-center gap-0.5 text-xs tabular-nums">
                            <img src={itemIcon(f.itemId)} alt={itemName(f.itemId)} width={24} height={24} className="h-6 w-6" />
                            {f.percent}%
                          </span>
                        ))}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={close} className="min-h-11 shrink-0 rounded-xl border-2 border-peach-600 px-5 font-semibold text-peach-600">
            Close
          </button>
        </div>
      )}
    </Sheet>
  );
}
