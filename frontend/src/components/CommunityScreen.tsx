import { type InventoryItem, itemName } from "@shared/items";
import type { CommunityResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { getCommunity, getInventory, giveToCommunity } from "../api";
import { BONNIE, endsText } from "../community";
import { characterIcon, itemIcon, personIcon } from "../icons";
import QuantityPicker from "./QuantityPicker";

// The Community Center and Bonnie McTogether, docs/specs/043-community-center.md. Top to bottom:
// her line, this week's goal with a progress bar, Give, the top 3 plus your place, the countdown.
// The server decides everything; this shows it.

const PLACE = ["1st", "2nd", "3rd"];

export default function CommunityScreen({
  onItems,
  onOffline,
  onToast,
  now = Date.now,
  random = Math.random,
}: {
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: { icon: string; text: string }) => void;
  now?: () => number;
  random?: () => number;
}) {
  const [town, setTown] = useState<CommunityResponse | null>(null);
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [thanked, setThanked] = useState(false);
  const [greeting] = useState(() => BONNIE.greetings[Math.floor(random() * BONNIE.greetings.length)]!);

  const load = () =>
    Promise.all([getCommunity(), getInventory()])
      .then(([t, i]) => {
        setTown(t);
        setItems(i);
      })
      .catch(onOffline);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  useEffect(() => {
    if (items) onItems?.(items);
  }, [items, onItems]);

  if (!town || !items) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Bonnie is finding her clipboard…
      </p>
    );
  }

  const { week, leaders, you } = town;
  const name = itemName(week.itemId);
  const have = items.find((i) => i.itemId === week.itemId)?.quantity ?? 0;
  const n = Math.min(Math.max(1, count), Math.max(1, have));
  // Rule 3 and the user's choice on lines: thanks after giving, else reached, missed or a greeting.
  const said = thanked ? BONNIE.thanks : week.reached ? BONNIE.reached : week.afterMiss ? BONNIE.missed : greeting;
  const percent = Math.min(100, Math.round((week.total / week.goal) * 100));
  const primary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
  const heading = "font-rounded text-lg font-bold";

  const give = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await giveToCommunity(n);
      if (answer.kind === "given") {
        const { items: bag, ...standing } = answer.answer;
        setTown(standing);
        setItems(bag);
        setThanked(true);
        setCount(1);
        onToast?.({ icon: itemIcon(week.itemId), text: `−${n} ${name}` });
      } else {
        await load(); // the Bag changed elsewhere: show what's really there
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <div className="flex items-center gap-3">
          <img src={personIcon("bonnie")} alt={BONNIE.name} width={112} height={112} className="h-28 w-28 shrink-0 rounded-2xl bg-peach-100" />
          <div>
            <p className="font-rounded text-lg font-bold">{BONNIE.name}</p>
            <p className="text-sm text-bark/70">Community Center</p>
          </div>
        </div>
        <p data-testid="bonnie-says" aria-live="polite" className="relative rounded-2xl bg-peach-100 p-3 font-semibold">
          <span aria-hidden="true" className="absolute -top-1.5 left-12 h-3 w-3 rotate-45 bg-peach-100" />
          {said}
        </p>
      </div>

      <section aria-labelledby="goal" className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
        <h2 id="goal" className={heading}>
          This week's goal
        </h2>
        <div className="flex items-center gap-3">
          <img src={itemIcon(week.itemId)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl bg-peach-100" />
          <div className="flex-1">
            <p className="font-semibold">
              {week.total} of {week.goal} {name}
            </p>
            <p className="text-sm text-bark/70">Medals this week: Tier {week.tier}</p>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label={`${name} given`}
          aria-valuemin={0}
          aria-valuemax={week.goal}
          aria-valuenow={Math.min(week.total, week.goal)}
          className="h-3 overflow-hidden rounded-full bg-peach-100"
        >
          <div className={`h-full rounded-full ${week.reached ? "bg-orchard" : "bg-peach-600"}`} style={{ width: `${percent}%` }} />
        </div>
        {week.reached && <p className="font-semibold text-orchard">Goal reached! You can still give to climb the board.</p>}
        <p data-testid="ends" className="text-sm text-bark/70">
          {endsText(week.endsAt, now())}
        </p>
      </section>

      <section aria-labelledby="give" className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
        <h2 id="give" className={heading}>
          Give
        </h2>
        {have === 0 ? (
          <p className="text-bark/70">You don't have any {name}. Bring some back and Bonnie will tick it off!</p>
        ) : (
          <>
            <p className="text-sm text-bark/70">
              You have {have} {name}.
            </p>
            <div className="flex items-center gap-3">
              <QuantityPicker value={n} max={have} name={name} onChange={setCount} disabled={busy} />
              <button type="button" disabled={busy} onClick={() => void give()} className={`${primary} flex-1`}>
                Give {n}
              </button>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="board" className="flex flex-col gap-2 rounded-2xl bg-card p-3 shadow-sm">
        <h2 id="board" className={heading}>
          Leaderboard
        </h2>
        {leaders.length === 0 ? (
          <p className="text-bark/70">Nobody has given yet this week. Be the first!</p>
        ) : (
          <ol aria-label="Top givers" className="flex flex-col gap-2">
            {leaders.map((l) => (
              <li key={l.place} className="flex items-center gap-3">
                <span className="w-9 font-bold">{PLACE[l.place - 1]}</span>
                <img src={characterIcon(l.iconId)} alt="" width={32} height={32} className="h-8 w-8 rounded-lg bg-peach-100" />
                <span className="flex-1 font-semibold">{l.userName}</span>
                <span className="tabular-nums">{l.given}</span>
              </li>
            ))}
          </ol>
        )}
        <p data-testid="your-place" className="border-t border-bark/10 pt-2 font-semibold">
          {you.place === null ? "You haven't given this week." : `You: ${you.place}${suffix(you.place)} place, ${you.given} given`}
        </p>
      </section>
    </div>
  );
}

function suffix(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 13) return "th";
  return ["th", "st", "nd", "rd"][n % 10] ?? "th";
}
