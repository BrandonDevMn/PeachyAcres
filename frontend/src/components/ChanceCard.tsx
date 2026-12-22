import { balance } from "@shared/balance";
import { chanceOf, findBonus, findDice, harderBy } from "@shared/chance";
import { type InventoryItem, type ItemId, itemName } from "@shared/items";
import type { RealMonth, StageAt, StageSkill } from "@shared/types";
import { itemIcon } from "../icons";
import { SKILL_NAME } from "../skills";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const signed = (points: number) => `${points < 0 ? "−" : "+"}${Math.abs(points)}%`;

/** ACT-13, ACT-14: why the chance is what it is, and what a hit can bring here. The server rolls; this only shows. */
export default function ChanceCard({
  gather,
  seasonal,
  level,
  tool,
  stage,
  month,
  finds = [],
}: {
  gather: StageSkill;
  seasonal: ItemId;
  level: number;
  /** The one in use, and the points it adds. */
  tool: { name: string; points: number } | null;
  stage: StageAt;
  month?: RealMonth;
  /** What the last go found, marked until the next. */
  finds?: InventoryItem[];
}) {
  const blessing = month ? findBonus(gather, month) : 0;
  const harder = harderBy(stage);
  const reasons: [string, number][] = [[`${SKILL_NAME[gather]} Lv ${level}`, level]];
  if (tool && tool.points > 0) reasons.push([tool.name, tool.points]);
  if (blessing > 0) reasons.push([`Blessing of ${MONTHS[month! - 1]}`, blessing]);
  if (harder > 0) reasons.push([`Stage ${stage.world}-${stage.stage}`, -harder]);
  const sum = balance.skills.baseChance + reasons.reduce((n, [, points]) => n + points, 0);
  const chance = chanceOf(level, (tool?.points ?? 0) + blessing - harder);

  return (
    <section aria-label="Your chances" data-testid="chance-card" className="rounded-xl bg-card px-3 py-2 shadow-sm ring-1 ring-bark/10">
      <h2 className="flex justify-between text-sm font-semibold">
        <span>Chance to find something</span>
        <span className="tabular-nums">{chance}%</span>
      </h2>
      <ul aria-label="Why" className="mt-1 text-sm text-bark/80">
        {([["Everyone starts with", null], ...reasons] as [string, number | null][]).map(([label, points]) => (
          <li key={label} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">{label}</span>
            <span className={`shrink-0 font-semibold tabular-nums ${points === null ? "" : points < 0 ? "text-peach-600" : "text-orchard"}`}>
              {points === null ? `${balance.skills.baseChance}%` : signed(points)}
            </span>
          </li>
        ))}
        {chance !== sum && <li>{chance > sum ? `It never goes below ${chance}%.` : `It never goes above ${chance}%.`}</li>}
      </ul>
      <h3 className="mt-2 border-t border-bark/10 pt-2 text-sm font-semibold">When you do, you get</h3>
      <ul aria-label="Finds" className="mt-1 grid grid-cols-2 gap-1.5">
        {findDice(gather, seasonal, stage, month).map((die) => {
          const got = finds.find((f) => f.itemId === die.itemId);
          return (
            <li key={die.itemId} data-open={die.open} className={`flex min-w-0 items-center gap-2 rounded-lg p-1 ${got ? "bg-orchard/15 ring-1 ring-orchard" : ""}`}>
              <img src={itemIcon(die.itemId)} alt="" width={32} height={32} className={`h-8 w-8 shrink-0 rounded-lg bg-peach-100 ${die.open ? "" : "opacity-40 grayscale"}`} />
              <span className="min-w-0 text-xs leading-tight">
                <span className="block font-semibold">{itemName(die.itemId)}</span>
                <span className="block text-bark/70">
                  {!die.open ? `From stage ${die.from.world}-${die.from.stage}` : die.percent === 100 ? "Every time" : `${die.percent}%`}
                  {got && <span className="font-bold text-orchard"> · got {got.quantity}</span>}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
