import { balance } from "@shared/balance";
import { chanceOf, findBonus, findDice, harderBy } from "@shared/chance";
import { RARITIES, rarityOf } from "@shared/fish";
import { type InventoryItem, itemName } from "@shared/items";
import { stageName, stageNumber } from "@shared/stages";
import { MONTH_NAMES } from "@shared/months";
import type { Month, RealMonth, StageAt, StageSkill } from "@shared/types";
import { itemIcon } from "../icons";
import { RARITY_COLOR, RARITY_NAME, oddsText } from "../rarity";
import { SKILL_NAME } from "../skills";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const signed = (points: number) => `${points < 0 ? "−" : "+"}${Math.abs(points)}%`;

/** ACT-13, ACT-14: why the chance is what it is, and what a hit can bring here. The server rolls; this only shows. */
export default function ChanceCard({
  gather,
  level,
  tool,
  stage,
  month,
  season,
  finds = [],
}: {
  gather: StageSkill;
  level: number;
  /** The one in use, and the points it adds. */
  tool: { name: string; points: number } | null;
  /** Fishing has none (FISH-1). */
  stage?: StageAt;
  month?: RealMonth;
  /** FISHUI-9: the player's season, once it has been read. */
  season?: Month;
  /** What the last go found, marked until the next. */
  finds?: InventoryItem[];
}) {
  const blessing = month ? findBonus(gather, month) : 0;
  const harder = stage ? harderBy(stage) : 0;
  const reasons: [string, number][] = [[`${SKILL_NAME[gather]} Lv ${level}`, level]];
  if (tool && tool.points > 0) reasons.push([tool.name, tool.points]);
  if (blessing > 0) reasons.push([`Blessing of ${MONTHS[month! - 1]}`, blessing]);
  if (stage && harder > 0) reasons.push([`Stage ${stageName(stageNumber(stage))}`, -harder]);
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
      {gather === "fishing" && (
        <>
          <h3 className="mt-2 border-t border-bark/10 pt-2 text-sm font-semibold">When you do, it's</h3>
          <ul aria-label="Rarities" className="mt-1 grid grid-cols-2 gap-1.5">
            {RARITIES.map((rarity) => (
              <li key={rarity} className={`flex items-center gap-2 rounded-lg px-1.5 py-1 text-sm ${finds.some((f) => rarityOf(f.itemId) === rarity) ? "bg-orchard/15 ring-1 ring-orchard" : ""}`}>
                <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: RARITY_COLOR[rarity] }} />
                <span className="min-w-0 flex-1 font-semibold">{RARITY_NAME[rarity]}</span>
                <span className="tabular-nums text-bark/80">{oddsText(rarity)}</span>
              </li>
            ))}
          </ul>
          {season && <p className="mt-1.5 text-sm text-bark/80">Core and {MONTH_NAMES[season]} fish are biting.</p>}
        </>
      )}
      {gather !== "fishing" && stage && (
        <>
          <h3 className="mt-2 border-t border-bark/10 pt-2 text-sm font-semibold">When you do, you get</h3>
      <ul aria-label="Finds" className="mt-1 grid grid-cols-2 gap-1.5">
        {findDice(gather, stage).map((die) => {
          const got = finds.find((f) => f.itemId === die.itemId);
          return (
            <li key={die.itemId} data-open={die.open} className={`flex min-w-0 items-center gap-2 rounded-lg p-1 ${got ? "bg-orchard/15 ring-1 ring-orchard" : ""}`}>
              <img src={itemIcon(die.itemId)} alt="" width={32} height={32} className={`h-8 w-8 shrink-0 rounded-lg bg-peach-100 ${die.open ? "" : "opacity-40 grayscale"}`} />
              <span className="min-w-0 text-xs leading-tight">
                <span className="block font-semibold">{itemName(die.itemId)}</span>
                <span className="block text-bark/70">
                  {!die.open ? `From stage ${stageName(die.from)}` : die.percent === 100 ? "Every time" : `${die.percent}%`}
                  {got && <span className="font-bold text-orchard"> · got {got.quantity}</span>}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
        </>
      )}
    </section>
  );
}
