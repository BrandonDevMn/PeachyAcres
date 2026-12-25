import { balance } from "@shared/balance";
import { useEffect, useState } from "react";
import { ITEMS, type InventoryItem } from "@shared/items";
import { type Crop, WINTURR_ABOUT, cropFor, cropNames } from "@shared/crops";
import { type OwnedTool, toolInfo, toolsOf } from "@shared/tools";
import type { FieldSlot, GameDate, Month, PlayerStats } from "@shared/types";
import { getField, getInventory, plantSlot, waterSlots } from "../api";
import { MONTH_NAMES } from "../calendar";
import { withEnergy } from "../energy";
import { type FieldIcon, farmIcon, fieldIcon, itemIcon } from "../icons";
import { forgetKnown, known, remember } from "../known";
import type { Page } from "../menus";
import { energyFor, inUse, useMyTools } from "../myTools";
import SeedChoice from "./SeedChoice";
import Sheet, { sheetBody } from "./Sheet";
import type { Toast } from "./Toasts";

const DAYS = balance.farming.daysToSprout;

// The field on the farm page, docs/design/farming.md, laid out by docs/ux/farm.md. The
// server decides everything (planting, watering, bearing); this screen shows the 10
// slots, opens a sheet for the one you tap, and sends what you choose.

/** "1 needs water", "3 need water". */
const needs = (n: number) => `${n} ${n === 1 ? "needs" : "need"} water`;

const NAMES: Record<string, string> = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));

/** Rule 6: each farm look's tint. Only colour; it means nothing for the game. */
export const FARM_TINT: Record<string, string> = {
  cottage: "bg-[#e4ebd6]",
  "tech-dome": "bg-[#dfe6ec]",
  "swamp-hut": "bg-[#dce3c8]",
  "desert-oasis": "bg-[#f3e3c3]",
};

/** FARMUI-12: the picture for a slot: with its fruit on the day it gave one. */
export function slotPicture(slot: FieldSlot): FieldIcon {
  if (!slot.crop) return "soil";
  if (slot.fruited) return `${slot.crop}-ripe`;
  return slot.sprouted ? `${slot.crop}-plant` : "sprout";
}

export type SlotState = "empty" | "thirsty" | "watered" | "fruited" | "frozen";

/** Rule 7: what a slot is, for its badge and its label. */
export function slotState(slot: FieldSlot, winter: boolean): SlotState {
  if (!slot.crop) return winter ? "frozen" : "empty";
  if (slot.fruited) return "fruited";
  return slot.wateredToday ? "watered" : "thirsty";
}

const BADGE: Record<SlotState, { glyph: string; className: string } | null> = {
  empty: null,
  thirsty: { glyph: "💧", className: "bg-sky-100" },
  watered: { glyph: "✓", className: "bg-orchard text-white" },
  fruited: { glyph: "★", className: "bg-[#f2c94c] text-bark" },
  frozen: { glyph: "❄", className: "bg-sky-100 text-sky-800" },
};

const storedNumber = (plot: number, slot: number) => (plot - 1) * 10 + slot;

/** What a slot says to VoiceOver. Tapping opens its sheet. */
function slotLabel(slot: FieldSlot, state: SlotState): string {
  if (state === "frozen") return `Slot ${slot.slot}: empty, no planting in Winter`;
  if (!slot.crop) return `Slot ${slot.slot}: empty`;
  const name = NAMES[slot.crop];
  if (state === "fruited") return `Slot ${slot.slot}: ${name}, gave a fruit today`;
  return `Slot ${slot.slot}: ${name}, ${slot.sprouted ? "" : `${slot.wateredDays} of ${DAYS} days, `}${state === "watered" ? "watered today" : "needs water"}`;
}

/** FARM-12: how long the season's plants have, for the planting pop-ups; null outside a season that grows any. */
export function seasonLeft(date: GameDate | undefined): string | null {
  if (!date || cropFor(date.month) === null) return null;
  const left = balance.time.daysPerMonth - date.day;
  return `${left === 0 ? "It's the last day" : `${left} day${left === 1 ? "" : "s"} left`} of ${MONTH_NAMES[date.month]}. Plants die when it ends.`;
}
/** FARM-12. */
export const TOO_LATE = "Too late to plant this season.";
export const isTooLate = (date: GameDate | undefined): boolean => !!date && date.day > balance.farming.lastPlantingDay;

/** FARM-8: "Watered 10 plants. +6 Pumpkin". */
export function wateredText(n: number, fruit: readonly InventoryItem[]): string {
  const got = fruit.map((f) => `+${f.quantity} ${NAMES[f.itemId]}`).join(", ");
  return `Watered ${n} plant${n === 1 ? "" : "s"}${got ? `. ${got}` : ""}`;
}

/** docs/ux/design-system.md: the last field seen this session, shown at once on the next visit (per plot, docs/design/farming.md). */
const fieldKey = (plot: number) => `field-${plot}`;
export const rememberField = (plot: number, slots: FieldSlot[]) => remember(fieldKey(plot), slots);
export const knownField = (plot: number) => known<FieldSlot[]>(fieldKey(plot));
export const forgetField = forgetKnown;

/** FARM-11: energy to plant or water one crop with the Watering can in use; the Wooden one's with none. */
export const canCost = (tools: readonly OwnedTool[] | null): number => energyFor("watering-can", tools);


type Answer = { kind: "done"; slots: FieldSlot[]; items?: InventoryItem[]; toast?: Toast; say?: string } | { kind: "refused"; message: string };

/** FARMUI-1: the farm's banner, with the season. Also leads the Farm page (docs/design/farming.md). */
export function FarmBanner({
  farm,
  month,
  headingId,
  onEdit,
}: {
  farm?: { iconId: string };
  month: Month;
  headingId?: string;
  /** docs/design/player.md: the banner opens the farm's editor, with a pencil to say so. */
  onEdit?: () => void;
}) {
  const crop = cropFor(month);
  const banner = (
    <div data-testid="farm-banner" className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left shadow-sm ${FARM_TINT[farm?.iconId ?? ""] ?? FARM_TINT.cottage}`}>
      {farm && <img src={farmIcon(farm.iconId)} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-xl bg-peach-100" />}
      <div className="min-w-0">
        {/* The farm's name is the HUD's title, so the banner leads with the season. */}
        <h2 id={headingId} className="font-rounded text-lg font-bold">
          {crop ? `Plant ${cropNames(month)} in ${MONTH_NAMES[month]}` : "Nothing grows in Winter"}
        </h2>
        <p className="text-sm text-bark/80">{crop ? crop.about : WINTURR_ABOUT}</p>
      </div>
      {onEdit && (
        <span aria-hidden="true" data-testid="edit-pencil" className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-lg">
          ✏️
        </span>
      )}
    </div>
  );
  if (!onEdit) return banner;
  return (
    <button type="button" aria-label="Edit your farm" onClick={onEdit} className="block min-h-11 min-w-11 w-full rounded-2xl">
      {banner}
    </button>
  );
}

export default function FieldScreen({
  plot = 1,
  date,
  energy,
  farm,
  inGrid = false,
  onSay,
  headingId = "your-field",
  reload = 0,
  given,
  bag,
  onStats,
  onItems,
  onSlots,
  onOffline,
  onGo,
  onToast,
}: {
  /** docs/design/farming.md: which plot this is (1 is the house's). */
  plot?: number;
  date: GameDate | undefined;
  /** docs/ux/design-system.md: energy now (DS-20). Unknown counts as enough. */
  energy?: number;
  /** Rule 6: the banner's picture and tint. */
  farm?: { name: string; iconId: string };
  /** FARMUI-11: only the slots, as two rows of the Plots page's one grid, numbered on from the plot before. */
  inGrid?: boolean;
  /** Where a message goes when the page shows it (in the grid it would push the rows apart). */
  onSay?: (message: string | null) => void;
  headingId?: string;
  /** Changes when the field should be read again in place. */
  reload?: number;
  /** The slots a farm-wide action just answered with, shown in place. */
  given?: FieldSlot[];
  /** The Bag, when the page keeps it (for the seed count). */
  bag?: InventoryItem[] | null;
  onItems?: (items: InventoryItem[]) => void;
  /** This plot's slots after planting or watering one, for the page's counts (FARMUI-4). */
  onSlots?: (slots: FieldSlot[]) => void;
  onStats: (stats: PlayerStats) => void;
  onOffline: () => void;
  /** Rule 8: the sheet's links to Petunia, fishing and mining. */
  onGo?: (page: Page) => void;
  onToast?: (toast: Toast) => void;
}) {
  const [slots, setSlots] = useState<FieldSlot[] | null>(known<FieldSlot[]>(fieldKey(plot)));
  // docs/ux/design-system.md: a remembered field shows at once; its buttons wait for the fresh one.
  const [fresh, setFresh] = useState(false);
  const [ownItems, setItems] = useState<InventoryItem[] | null>(null);
  const items = bag ?? ownItems;
  // FARM-11: what planting or watering one crop costs with the can in use (the server decides).
  const each = canCost(useMyTools(items));
  const [busy, setBusy] = useState(false);
  const [message, setOwnMessage] = useState<string | null>(null);
  const setMessage = onSay ?? setOwnMessage;
  /** A slot's number on the page: Plot 2 starts at 11 in the grid. */
  const numbered = (n: number) => (inGrid ? storedNumber(plot, n) : n);
  const [open, setOpen] = useState<number | null>(null);
  const month = date?.month ?? "sprong";
  const winter = cropFor(month) === null;

  useEffect(() => {
    getField(plot)
      .then((f) => {
        setSlots(f);
        setFresh(true);
      })
      .catch(onOffline);
    // The seed count is a help, not a must: without it the sheet just leaves the count out.
    getInventory().then(setItems).catch(() => {});
  }, [reload]);

  useEffect(() => {
    if (given) setSlots(given);
  }, [given]);

  /** Runs one action; a refusal shows its message and re-reads the field. */
  const run = async (action: () => Promise<Answer>) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await action();
      if (answer.kind === "done") {
        setSlots(answer.slots);
        onSlots?.(answer.slots);
        if (answer.items) {
          setItems(answer.items);
          onItems?.(answer.items);
        }
        setMessage(answer.say ?? null);
        if (answer.toast) onToast?.(answer.toast);
      } else {
        setMessage(answer.message);
        const now = await getField(plot);
        setSlots(now);
        onSlots?.(now);
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const plant = (slot: FieldSlot, crop: Crop) =>
    run(async () => {
      const answer = await plantSlot(slot.slot, plot, crop.id);
      if (answer.kind === "refused") return answer;
      onStats(answer.result.stats);
      const { seed } = crop;
      return { kind: "done", slots: answer.result.slots, items: answer.result.items, toast: { icon: itemIcon(seed), text: `−1 ${NAMES[seed]}` } };
    });

  const water = (slot?: FieldSlot) =>
    run(async () => {
      const answer = await waterSlots(slot?.slot, plot);
      if (answer.kind === "refused") return answer;
      onStats(answer.result.stats);
      const { watered: n, fruit = [], items: after } = answer.result;
      return n === 0
        ? { kind: "done", slots: answer.result.slots, say: "Nothing needs water right now." }
        : {
            kind: "done",
            slots: answer.result.slots,
            items: after,
            // FARM-8: a plant that could have borne today and didn't says so.
            toast: { ...(fruit[0] ? { icon: itemIcon(fruit[0].itemId) } : {}), text: slot?.mayBear && fruit.length === 0 ? "Watered. No fruit today." : wateredText(n, fruit) },
          };
    });

  useEffect(() => {
    if (slots) rememberField(plot, slots);
  }, [slots]);

  const thirsty = (slots ?? []).filter((s) => slotState(s, winter) === "thirsty").length;
  const openSlot = slots?.find((s) => s.slot === open) ?? null;

  return (
    <section aria-labelledby={inGrid ? undefined : headingId} aria-label={inGrid ? `Plot ${plot}` : undefined} className="flex flex-col gap-3">
      {/* Rule 6: the farm's banner. */}
      {!inGrid ? <FarmBanner farm={farm} month={month} headingId={headingId} /> : null}

      {slots === null ? (
        <div aria-busy="true" aria-label="Loading your field" className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-lg bg-peach-100" />
          ))}
        </div>
      ) : (
        <ul aria-label="Field" className="grid grid-cols-5 gap-1.5">
          {slots.map((slot) => {
            const state = slotState(slot, winter);
            const badge = BADGE[state];
            return (
              <li key={slot.slot}>
                <button
                  type="button"
                  disabled={busy || !fresh}
                  aria-label={slotLabel({ ...slot, slot: numbered(slot.slot) }, state)}
                  aria-haspopup="dialog"
                  data-state={state}
                  onClick={() => setOpen(slot.slot)}
                  className={`relative block aspect-square min-h-11 min-w-11 w-full overflow-hidden rounded-lg shadow-sm disabled:opacity-80 ${state === "fruited" ? "ring-2 ring-[#e0b23a]" : "ring-1 ring-peach-100"}`}
                >
                  <img src={fieldIcon(slotPicture(slot))} alt="" width={48} height={48} className="h-full w-full" />
                  {state === "frozen" && <span aria-hidden="true" className="absolute inset-0 bg-sky-100/55" />}
                  {badge && (
                    <span aria-hidden="true" data-testid="badge" className={`absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold leading-none ${badge.className}`}>
                      {badge.glyph}
                    </span>
                  )}
                  {slot.crop && !slot.sprouted && (
                    <span className="absolute inset-x-0 bottom-0 bg-black/45 text-center text-[10px] font-bold tabular-nums text-white">
                      {slot.wateredDays}/{DAYS}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Rule 9: Water all, saying how many. */}
      {!inGrid && <button
        type="button"
        disabled={busy || !fresh || thirsty === 0}
        aria-label={thirsty === 0 ? "Nothing needs water" : `Water all, ${needs(thirsty)}, ${each} energy each`}
        onClick={withEnergy(energy, each, () => water())}
        className="flex min-h-11 w-full flex-col items-center justify-center rounded-xl bg-energy px-6 py-2 font-semibold text-white active:opacity-80 disabled:bg-stone-300 disabled:text-stone-600"
      >
        {thirsty === 0 ? (
          <span>Nothing needs water</span>
        ) : (
          <>
            <span>Water all ({needs(thirsty)})</span>
            <span className="text-xs font-normal">{each} energy each</span>
          </>
        )}
      </button>}
      {!inGrid && (
        <p role="status" className="min-h-6 text-center text-sm font-semibold text-bark/80">
          {message}
        </p>
      )}

      {/* Rule 8: the slot's sheet. */}
      {openSlot && (
        <Sheet labelledBy="slot-sheet-title" onClosed={() => setOpen(null)}>
          {(close) => {
            const state = slotState(openSlot, winter);
            const act = (fn: () => Promise<void>) => async () => {
              await fn();
              close();
            };
            const goTo = (page: Page) => () => {
              close();
              onGo?.(page);
            };
            const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 font-semibold text-white active:bg-peach-500 disabled:opacity-60";
            const secondary = "min-h-11 min-w-11 w-full rounded-xl border-2 border-peach-600 px-6 font-semibold text-peach-600";
            return (
              <div className={`${sheetBody} items-center`}>
                {state === "frozen" ? (
                  <>
                    <h2 id="slot-sheet-title" className="font-rounded text-xl font-bold">
                      Slot {numbered(openSlot.slot)} is empty
                    </h2>
                    <p>Nothing can be planted until Spring.</p>
                    <button type="button" onClick={goTo("pond")} className={secondary}>
                      Go fishing
                    </button>
                    <button type="button" onClick={goTo("tunnel")} className={secondary}>
                      Go mining
                    </button>
                  </>
                ) : state === "empty" && isTooLate(date) ? (
                  <>
                    <h2 id="slot-sheet-title" className="font-rounded text-xl font-bold">
                      Slot {numbered(openSlot.slot)} is empty
                    </h2>
                    <p>{TOO_LATE}</p>
                    <p className="text-sm text-bark/80">{seasonLeft(date)}</p>
                  </>
                ) : state === "empty" ? (
                  <>
                    <h2 id="slot-sheet-title" className="font-rounded text-xl font-bold">
                      What do you want to plant?
                    </h2>
                    {seasonLeft(date) && <p className="text-sm text-bark/80">{seasonLeft(date)}</p>}
                    <SeedChoice
                      month={month}
                      items={items}
                      busy={busy}
                      line={(n) => `${each} energy · You have ${n}`}
                      onPick={(crop) => withEnergy(energy, each, act(() => plant(openSlot, crop)))()}
                      onBuy={goTo("petunia")}
                    />
                  </>
                ) : (
                  <>
                    <h2 id="slot-sheet-title" className="font-rounded text-xl font-bold">
                      {NAMES[openSlot.crop!]}
                    </h2>
                    <img src={fieldIcon(slotPicture(openSlot))} alt="" width={64} height={64} className="h-16 w-16 rounded-xl" />
                    {!openSlot.sprouted && (
                      <>
                        <div
                          role="progressbar"
                          aria-label="Days watered"
                          aria-valuemin={0}
                          aria-valuemax={DAYS}
                          aria-valuenow={openSlot.wateredDays}
                          className="h-2.5 w-full overflow-hidden rounded-full bg-bark/10"
                        >
                          <div className="h-full rounded-full bg-orchard" style={{ width: `${(openSlot.wateredDays / DAYS) * 100}%` }} />
                        </div>
                        <p className="text-sm">
                          Sprouting: {openSlot.wateredDays} of {DAYS} days watered
                        </p>
                      </>
                    )}
                    {openSlot.sprouted && state === "thirsty" && <p className="text-sm">{openSlot.mayBear ? "It may have a fruit for you today." : "Water it today and tomorrow, and it may have a fruit for you."}</p>}
                    {state !== "thirsty" ? (
                      <p className="font-semibold text-orchard">{state === "fruited" ? "It gave you a fruit today." : "Watered today."} Come back tomorrow.</p>
                    ) : (
                      <>
                        <button type="button" disabled={busy} onClick={withEnergy(energy, each, act(() => water(openSlot)))} className={primary}>
                          Water ({each} energy)
                        </button>
                      </>
                    )}
                  </>
                )}
                <button type="button" onClick={close} className="min-h-11 min-w-11 w-full rounded-xl px-6 font-semibold text-bark/70">
                  Close
                </button>
              </div>
            );
          }}
        </Sheet>
      )}
    </section>
  );
}
