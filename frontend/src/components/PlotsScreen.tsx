import { peachies } from "@shared/money";
import { type Crop, cropsFor } from "@shared/crops";
import type { InventoryItem } from "@shared/items";
import type { FieldAllAction, FieldSlot, GameDate, PlayerStats, PlotsResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { buyPlot, fieldAll, getPlots } from "../api";
import { countsOf } from "../home";
import { fieldIcon, itemIcon } from "../icons";
import { known, remember } from "../known";
import type { Page } from "../menus";
import { inUse, ownsAny, useMyTools } from "../myTools";
import ConfirmDialog from "./ConfirmDialog";
import SeedChoice, { seedsOf } from "./SeedChoice";
import Sheet from "./Sheet";
import FieldScreen, { HARVEST_ENERGY, waterCost } from "./FieldScreen";
import ToolCard from "./ToolCard";
import MenuItemRow from "./MenuItemRow";
import type { Toast } from "./Toasts";

type Bulk = FieldAllAction;
/** FARMUI-17: the button while its action runs. */
const RUNNING: Record<Bulk, string> = { plant: "Planting…", water: "Watering…", harvest: "Harvesting…" };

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
  const [running, setRunning] = useState<Bulk | null>(null);
  const [given, setGiven] = useState<Record<number, FieldSlot[]>>({});
  const [revision, setRevision] = useState(0);
  const load = () => getPlots().then((p) => { setList(remember("plots", p)); setFresh(true); }).catch(onOffline);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tools = useMyTools(items);
  if (!list) return <p role="status" className="pt-5 text-center text-stone-600">Walking out to the fields…</p>;
  const locked = busy || !fresh;
  const next = list.plots.length + 1;
  const short = have !== null && have < list.nextPrice;
  const month = date?.month ?? "sprong";
  const crops = cropsFor(month);
  const seeds = items ? crops.reduce((n, crop) => n + seedsOf(crop, items), 0) : 0;
  const empty = list.plots.reduce((n, p) => n + p.empty, 0);
  const thirsty = list.plots.reduce((n, p) => n + p.thirsty, 0);
  const ripe = list.plots.reduce((n, p) => n + p.ripe, 0);
  const canPlant = empty > 0 && seeds > 0;
  const each = waterCost(tools); // FARM-11
  // FARMUI-4: as many as energy and the Watering can in use cover.
  const can = inUse("watering-can", tools);
  const uses = can?.usesLeft ?? 0;
  const canWater = Math.min(thirsty, uses, Math.floor(energy / each));
  const canHarvest = Math.min(ripe, uses, Math.floor(energy / HARVEST_ENERGY));
  const noCan = ownsAny("watering-can", tools) ? "Pick a watering can" : "Need watering can";
  const of = (n: number, all: number) => (n < all ? `${n} of ${all}` : `${n}`);

  const buy = async () => {
    if (busy) return; setBusy(true);
    try {
      const answer = await buyPlot(next);
      if (answer.kind === "bought") {
        const { items: after, ...plots } = answer.answer;
        setList(remember("plots", plots)); onItems?.(after); setMessage(null);
        onToast?.({ icon: itemIcon("gold"), text: `−${peachies(list.nextPrice)}` });
      } else { setMessage(answer.message); await load(); }
      setBusy(false);
    } catch { onOffline(); }
  };

  const refresh = async () => { await load(); setRevision((n) => n + 1); };
  // FARM-10: one request for the whole farm; its answer updates every plot, the Bag and the energy.
  const runBulk = async (kind: Bulk, crop?: Crop) => {
    if (busy) return; setAskingBulk(null); setBusy(true); setRunning(kind); setMessage(null);
    try {
      const answer = await fieldAll(kind, crop?.id);
      if (answer.kind === "done") {
        const { plots, items: after, stats, slots, crops } = answer.result;
        setGiven(Object.fromEntries(plots.map((p) => [p.plot, p.slots])));
        setList(remember("plots", { plots: plots.map(({ slots: _, ...counts }) => counts), nextPrice: list.nextPrice }));
        onItems?.(after); onStats(stats);
        const n = kind === "harvest" ? crops : slots;
        onToast?.(kind === "plant"
          ? { icon: crop ? itemIcon(crop.seed) : undefined, text: `Planted ${n} crop${n === 1 ? "" : "s"}` }
          : kind === "water" ? { text: `Watered ${n} plant${n === 1 ? "" : "s"}` } : { text: `Harvested ${n} crop${n === 1 ? "" : "s"}` });
      } else { setMessage(answer.message); await refresh(); }
      setRunning(null); setBusy(false);
    } catch { onOffline(); }
  };
  /** FARMUI-4: one slot changed, so the farm-wide labels count it at once. */
  const counted = (plot: number, slots: FieldSlot[]) =>
    setList((now) => now && remember("plots", { ...now, plots: now.plots.map((p) => (p.plot === plot ? { plot, ...countsOf(slots) } : p)) }));

  const actions: Array<{ kind: Bulk; label: string; disabled: boolean }> = [
    { kind: "plant", label: crops.length === 0 ? "Plant all · Ground frozen" : empty === 0 ? "Plant all · No empty slots" : seeds === 0 ? "Plant all · No seeds" : `Plant all · ${empty} empty slot${empty === 1 ? "" : "s"}`, disabled: locked || !canPlant },
    { kind: "water", label: thirsty === 0 ? "Water all · Nothing thirsty" : !can ? `Water all · ${noCan}` : canWater === 0 ? `Water all · Need ${each - energy} more energy` : `Water all · ${of(canWater, thirsty)} crops · ${canWater * each} energy`, disabled: locked || canWater === 0 },
    { kind: "harvest", label: ripe === 0 ? "Harvest all · Nothing ready" : !can ? `Harvest all · ${noCan}` : canHarvest === 0 ? `Harvest all · Need ${HARVEST_ENERGY - energy} more energy` : `Harvest all · ${of(canHarvest, ripe)} crops · ${canHarvest * HARVEST_ENERGY} energy`, disabled: locked || canHarvest === 0 },
  ];

  return <>
    <div aria-label="Farm-wide plot actions" className="grid grid-cols-2 gap-2">
      {actions.map((a) => <button key={a.kind} type="button" disabled={a.disabled} onClick={() => setAskingBulk(a.kind)} className="min-h-14 rounded-xl bg-peach-600 px-3 py-2 font-semibold text-white disabled:bg-stone-300 disabled:text-stone-600 last:col-span-2">{running === a.kind ? RUNNING[a.kind] : a.label}</button>)}
    </div>
    {message && <p role="status" className="text-center font-semibold text-peach-600">{message}</p>}
    <ToolCard kind="watering-can" items={items} noTool="You need a watering can. Petunia gives your first one free." onOffline={onOffline} />
    {/* FARMUI-11: every plot's two rows, one after the other, as one grid. */}
    <div aria-label="Your plots" className="flex flex-col gap-1.5 rounded-2xl bg-card p-3 shadow-sm">
      {list.plots.map((p) => <FieldScreen key={p.plot} inGrid onSay={(m) => { setMessage(m); if (m) onToast?.({ text: m }); }} reload={revision} given={given[p.plot]} bag={items} onItems={onItems} onSlots={(slots) => counted(p.plot, slots)} plot={p.plot} date={date} energy={energy} farm={farm} onStats={onStats} onOffline={onOffline} onGo={onGo} onToast={onToast} />)}
    </div>
    <ul aria-label="Buy land" className="flex flex-col gap-3"><li><MenuItemRow iconSrc={fieldIcon("sprout")} name={`Buy Plot ${next}`} description={short ? `You need ${peachies(list.nextPrice)}` : peachies(list.nextPrice)} disabled={short || locked} onClick={() => setAskingBuy(true)} /></li></ul>
    {askingBuy && <ConfirmDialog tone="normal" title={`Buy Plot ${next}?`} text={`Buy Plot ${next} for ${peachies(list.nextPrice)}?`} confirmLabel="Buy" cancelLabel="Not now" onConfirm={() => { setAskingBuy(false); void buy(); }} onCancel={() => setAskingBuy(false)} />}
    {/* FARMUI-14: choosing the seed is the confirmation. */}
    {askingBulk === "plant" && <Sheet labelledBy="seed-title" onClosed={() => setAskingBulk((now) => (now === "plant" ? null : now))}>
      {(close) => <div className="flex flex-col items-center gap-3">
        <h2 id="seed-title" className="font-rounded text-xl font-bold">What do you want to plant?</h2>
        <SeedChoice month={month} items={items} busy={busy} line={(n) => `Plants ${of(Math.min(n, empty), empty)} slot${empty === 1 ? "" : "s"} · You have ${n}`} onPick={(crop) => { close(); void runBulk("plant", crop); }} onBuy={() => { close(); onGo?.("petunia"); }} />
        <button type="button" onClick={close} className="min-h-11 min-w-11 w-full rounded-xl px-6 font-semibold text-bark/70">Not now</button>
      </div>}
    </Sheet>}
    {askingBulk && askingBulk !== "plant" && <ConfirmDialog tone="normal" title={`${askingBulk[0]!.toUpperCase()}${askingBulk.slice(1)} all?`} text={actions.find((a) => a.kind === askingBulk)!.label} confirmLabel={`${askingBulk[0]!.toUpperCase()}${askingBulk.slice(1)} all`} cancelLabel="Not now" onConfirm={() => void runBulk(askingBulk)} onCancel={() => setAskingBulk(null)} />}
  </>;
}
