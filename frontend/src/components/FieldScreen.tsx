import { useEffect, useState } from "react";
import { ITEMS } from "@shared/items";
import { cropFor } from "@shared/crops";
import type { FieldSlot, GameDate, PlayerStats } from "@shared/types";
import { getField, harvestSlot, plantSlot, waterSlots } from "../api";
import { type FieldIcon, fieldIcon } from "../icons";

// The field on the farm page, docs/specs/029-farming.md. The server decides everything (planting,
// watering, ripening, withering); this screen shows the 10 slots and sends what the player taps.

/** Watered days before a growing crop shows its bigger plant (rule 1). */
export const BIG_PLANT_AT = 5;

const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));

/** The picture for a slot. */
export function slotPicture(slot: FieldSlot): FieldIcon {
  if (!slot.crop) return "soil";
  if (slot.ripe) return `${slot.crop}-ripe`;
  return slot.wateredDays >= BIG_PLANT_AT ? `${slot.crop}-plant` : "sprout";
}

/** What a slot says to a screen reader, and what tapping it will do. */
function slotLabel(slot: FieldSlot): string {
  if (!slot.crop) return `Slot ${slot.slot}: empty. Plant`;
  const name = NAMES[slot.crop];
  if (slot.ripe) return `Slot ${slot.slot}: ${name}, ripe. Harvest`;
  return `Slot ${slot.slot}: ${name}, ${slot.wateredDays} of 10 days, ${slot.wateredToday ? "watered today" : "needs water. Water"}`;
}

export default function FieldScreen({
  date,
  onStats,
  onOffline,
}: {
  date: GameDate | undefined;
  onStats: (stats: PlayerStats) => void;
  onOffline: () => void;
}) {
  const [slots, setSlots] = useState<FieldSlot[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const crop = cropFor(date?.month ?? "sprong");

  useEffect(() => {
    getField().then(setSlots).catch(onOffline);
  }, []);

  /** Runs one action; a refusal shows its message and re-reads the field. */
  const run = async (action: () => Promise<{ kind: "done"; slots: FieldSlot[]; say: string } | { kind: "refused"; message: string }>) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await action();
      if (answer.kind === "done") {
        setSlots(answer.slots);
        setMessage(answer.say);
      } else {
        setMessage(answer.message);
        setSlots(await getField());
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const tap = (slot: FieldSlot) =>
    run(async () => {
      if (!slot.crop) {
        const answer = await plantSlot(slot.slot);
        if (answer.kind === "refused") return answer;
        // Rule 6's warning: a crop planted late can't get its 10 days.
        const left = 30 - ((date?.dayCount ?? 0) % 30);
        const say = left < 10 ? `Planted! Only ${left} day${left === 1 ? "" : "s"} left this season.` : "Planted!";
        return { kind: "done", slots: answer.result.slots, say };
      }
      if (slot.ripe) {
        const answer = await harvestSlot(slot.slot);
        if (answer.kind === "refused") return answer;
        return { kind: "done", slots: answer.result.slots, say: `You harvested a ${NAMES[answer.result.harvested.itemId]}!` };
      }
      const answer = await waterSlots(slot.slot);
      if (answer.kind === "refused") return answer;
      onStats(answer.result.stats);
      return { kind: "done", slots: answer.result.slots, say: "Watered!" };
    });

  const waterAll = () =>
    run(async () => {
      const answer = await waterSlots();
      if (answer.kind === "refused") return answer;
      onStats(answer.result.stats);
      const n = answer.result.watered;
      return { kind: "done", slots: answer.result.slots, say: n === 0 ? "Nothing needs water right now." : `Watered ${n} plant${n === 1 ? "" : "s"}!` };
    });

  return (
    <section aria-labelledby="your-field" className="flex flex-col gap-2">
      <h2 id="your-field" className="pt-2 text-sm font-bold uppercase tracking-wide text-stone-600">
        Your field
      </h2>
      <p className="text-sm text-stone-600">
        {crop ? `${crop.name} grow in ${date ? date.month[0]!.toUpperCase() + date.month.slice(1) : "Sprong"}. ${crop.about}` : "The ground is frozen. Nothing grows in Winturr."}
      </p>
      {slots === null ? (
        <div aria-busy="true" aria-label="Loading your field" className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-lg bg-peach-100" />
          ))}
        </div>
      ) : (
        <ul aria-label="Field" className="grid grid-cols-5 gap-1.5">
          {slots.map((slot) => (
            <li key={slot.slot}>
              <button
                type="button"
                disabled={busy}
                aria-label={slotLabel(slot)}
                onClick={() => void tap(slot)}
                className="relative block aspect-square w-full overflow-hidden rounded-lg shadow-sm ring-1 ring-peach-100 disabled:opacity-80"
              >
                <img src={fieldIcon(slotPicture(slot))} alt="" width={48} height={48} className="h-full w-full" />
                {slot.crop && !slot.ripe && (
                  <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/45 px-1 text-[10px] font-bold text-white">
                    <span className="tabular-nums">{slot.wateredDays}/10</span>
                    <span aria-hidden="true">{slot.wateredToday ? "✓" : "💧"}</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        disabled={busy || slots === null}
        onClick={() => void waterAll()}
        className="min-h-11 w-full rounded-xl bg-sky-600 px-6 font-semibold text-white active:bg-sky-500 disabled:opacity-60"
      >
        Water all (1 energy each)
      </button>
      <p role="status" className="min-h-6 text-center text-sm font-semibold text-stone-700">
        {message}
      </p>
    </section>
  );
}
