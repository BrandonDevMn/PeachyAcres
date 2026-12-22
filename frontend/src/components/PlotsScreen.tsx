import { balance } from "@shared/balance";
import { cropFor } from "@shared/crops";
import type { InventoryItem } from "@shared/items";
import type { GameDate, PlayerStats, PlotsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { buyPlot, getField, getPlots, harvestSlot, plantSlot, waterSlots } from "../api";
import { fieldIcon, itemIcon } from "../icons";
import { known, remember } from "../known";
import type { Page } from "../menus";
import ConfirmDialog from "./ConfirmDialog";
import FieldScreen from "./FieldScreen";
import MenuItemRow from "./MenuItemRow";
import type { Toast } from "./Toasts";

const gold = (n: number) => `${n.toLocaleString("en-US")} Gold`;
type Bulk = "plant" | "water" | "harvest";

export default function PlotsScreen({ gold: have, items = null, date, energy = 0, farm, onStats = () => {}, onItems, onOffline, onGo, onToast }: {
  gold: number | null; items?: InventoryItem[] | null; date?: GameDate; energy?: number;
  farm?: { name: string; iconId: string }; onStats?: (stats: PlayerStats) => void; onOpen?: (plot: number) => void;
  onItems?: (items: InventoryItem[]) => void; onOffline: () => void; onGo?: (page: Page) => void; onToast?: (toast: Toast) => void;
}) {
  const [list, setList] = useState<PlotsResponse | null>(known<PlotsResponse>("plots"));
  // DS-15: what was last known shows at once; the buttons wait for the fresh answer.
  const [fresh, setFresh] = useState(false);
  const [askingBuy, setAskingBuy] = useState(false);
  const [askingBulk, setAskingBulk] = useState<Bulk | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const load = () => getPlots().then((p) => { setList(remember("plots", p)); setFresh(true); }).catch(onOffline);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!list) return <p role="status" className="pt-5 text-center text-stone-600">Walking out to the fields…</p>;
  const locked = busy || !fresh;
  const next = list.plots.length + 1;
  const short = have !== null && have < list.nextPrice;
  const crop = cropFor(date?.month ?? "sprong");
  const seeds = crop && items ? (items.find((i) => i.itemId === crop.seed)?.quantity ?? 0) : 0;
  const empty = list.plots.reduce((n, p) => n + p.empty, 0);
  const thirsty = list.plots.reduce((n, p) => n + p.thirsty, 0);
  const ripe = list.plots.reduce((n, p) => n + p.ripe, 0);
  const plantCount = Math.min(empty, seeds);
  const waterCost = thirsty * balance.farming.waterEnergy;

  const buy = async () => {
    if (busy) return; setBusy(true);
    try {
      const answer = await buyPlot(next);
      if (answer.kind === "bought") {
        const { items: after, ...plots } = answer.answer;
        setList(remember("plots", plots)); onItems?.(after); setMessage(null);
        onToast?.({ icon: itemIcon("gold"), text: `−${gold(list.nextPrice)}` });
      } else { setMessage(answer.message); await load(); }
      setBusy(false);
    } catch { onOffline(); }
  };

  const refresh = async () => { await load(); setRevision((n) => n + 1); };
  const runBulk = async (kind: Bulk) => {
    if (busy) return; setAskingBulk(null); setBusy(true); setMessage(null);
    try {
      const fields = await Promise.all(list.plots.map(async (p) => ({ plot: p.plot, slots: await getField(p.plot) })));
      if (kind === "plant") {
        const targets = fields.flatMap((f) => f.slots.filter((s) => !s.crop).map((s) => ({ plot: f.plot, slot: s.slot }))).slice(0, plantCount);
        let after: InventoryItem[] | undefined;
        for (const target of targets) { const answer = await plantSlot(target.slot, target.plot); if (answer.kind === "refused") throw new Error(answer.message); after = answer.result.items; }
        if (after) onItems?.(after);
        onToast?.({ icon: crop ? itemIcon(crop.seed) : undefined, text: `Planted ${targets.length} crop${targets.length === 1 ? "" : "s"}` });
      } else if (kind === "water") {
        let watered = 0;
        for (const field of fields.filter((f) => f.slots.some((s) => s.crop && !s.ripe && !s.wateredToday))) {
          const answer = await waterSlots(undefined, field.plot); if (answer.kind === "refused") throw new Error(answer.message);
          watered += answer.result.watered; onStats(answer.result.stats);
        }
        onToast?.({ text: `Watered ${watered} plant${watered === 1 ? "" : "s"}` });
      } else {
        const targets = fields.flatMap((f) => f.slots.filter((s) => s.ripe).map((s) => ({ plot: f.plot, slot: s.slot })));
        let after: InventoryItem[] | undefined; let harvested = 0;
        for (const target of targets) { const answer = await harvestSlot(target.slot, target.plot); if (answer.kind === "refused") throw new Error(answer.message); after = answer.result.items; harvested += answer.result.harvested.quantity; }
        if (after) onItems?.(after);
        onToast?.({ text: `Harvested ${harvested} crop${harvested === 1 ? "" : "s"}` });
      }
      await refresh(); setBusy(false);
    } catch (error) { setMessage(error instanceof Error ? error.message : "That farm job could not finish."); await refresh(); setBusy(false); }
  };

  const actions: Array<{ kind: Bulk; label: string; disabled: boolean }> = [
    { kind: "plant", label: !crop ? "Plant all · Ground frozen" : plantCount === 0 ? (empty === 0 ? "Plant all · No empty slots" : "Plant all · No seeds") : `Plant all · ${plantCount} slots · ${plantCount} seeds`, disabled: locked || plantCount === 0 },
    { kind: "water", label: thirsty === 0 ? "Water all · Nothing thirsty" : energy < waterCost ? `Water all · Need ${waterCost - energy} more energy` : `Water all · ${thirsty} crops · ${waterCost} energy`, disabled: locked || thirsty === 0 || energy < waterCost },
    { kind: "harvest", label: ripe === 0 ? "Harvest all · Nothing ready" : `Harvest all · ${ripe} crops · No energy`, disabled: locked || ripe === 0 },
  ];

  return <>
    <div aria-label="Farm-wide plot actions" className="grid grid-cols-2 gap-2">
      {actions.map((a) => <button key={a.kind} type="button" disabled={a.disabled} onClick={() => setAskingBulk(a.kind)} className="min-h-14 rounded-xl bg-peach-600 px-3 py-2 font-semibold text-white disabled:bg-stone-300 disabled:text-stone-600 last:col-span-2">{a.label}</button>)}
    </div>
    {message && <p role="status" className="text-center font-semibold text-peach-600">{message}</p>}
    <div aria-label="Your plots" className="flex flex-col gap-5">
      {list.plots.map((p) => <section key={p.plot} aria-labelledby={`plot-${p.plot}`} className="rounded-2xl bg-card p-3 shadow-sm">
        <h2 id={`plot-${p.plot}`} className="mb-3 font-rounded text-lg font-bold">Plot {p.plot}</h2>
        <FieldScreen reload={revision} plot={p.plot} date={date} energy={energy} farm={farm} showBanner={false} showWaterAll={false} headingId={`plot-${p.plot}`} onStats={onStats} onOffline={onOffline} onGo={onGo} onToast={onToast} />
      </section>)}
    </div>
    <ul aria-label="Buy land" className="flex flex-col gap-3"><li><MenuItemRow iconSrc={fieldIcon("sprout")} name={`Buy Plot ${next}`} description={short ? `You need ${gold(list.nextPrice)}` : gold(list.nextPrice)} disabled={short || locked} onClick={() => setAskingBuy(true)} /></li></ul>
    {askingBuy && <ConfirmDialog tone="normal" title={`Buy Plot ${next}?`} text={`Buy Plot ${next} for ${gold(list.nextPrice)}?`} confirmLabel="Buy" cancelLabel="Not now" onConfirm={() => { setAskingBuy(false); void buy(); }} onCancel={() => setAskingBuy(false)} />}
    {askingBulk && <ConfirmDialog tone="normal" title={`${askingBulk[0]!.toUpperCase()}${askingBulk.slice(1)} all?`} text={actions.find((a) => a.kind === askingBulk)!.label} confirmLabel={`${askingBulk[0]!.toUpperCase()}${askingBulk.slice(1)} all`} cancelLabel="Not now" onConfirm={() => void runBulk(askingBulk)} onCancel={() => setAskingBulk(null)} />}
  </>;
}
