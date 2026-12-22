import { peachies } from "@shared/money";
import type { InventoryItem } from "@shared/items";
import { itemName } from "@shared/items";
import { balance } from "@shared/balance";
import type { AdventureResponse, Dog, DogCoat, DogsResponse, KennelView, PlayerStats } from "@shared/types";
import { useEffect, useState } from "react";
import { buyDog, fillKennelTrough, getDogs, getInventory, nameDog, sendAllDogs, sendDog } from "../api";
import { ADVENTURE_ENERGY, COAT_NAME, DOGS_SAY, DOG_PRICE, dogPicture, fill, sleepingPicture } from "../dogs";
import { dogBedIcon, dogIcon, itemIcon } from "../icons";
import { known, remember } from "../known";
import { inUse, ownsAny, useMyTools } from "../myTools";
import ToolCard from "./ToolCard";
import NameField, { typedNameError } from "./NameField";
import ConfirmDialog from "./ConfirmDialog";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// Cavaliers, docs/design/dogs.md: Daisy's Cavaliers (her shop page) and the farm's Kennels
// page. The server builds, sells, rolls and keeps everything; these show it in the user's words.

const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
const secondary = "min-h-11 min-w-11 rounded-xl border-2 border-peach-600 px-3 font-semibold text-peach-600 disabled:border-stone-300 disabled:text-stone-500";
/** DOG-8: the server's words for no pail. */
const NO_PAIL = "You need a milk pail. Daisy has one for you in Peachyville.";
const pick = <T,>(lines: readonly T[], random: () => number) => lines[Math.floor(random() * lines.length)]!;

/** Daisy's Cavaliers, under her shop: pick a coat, buy into the first open spot. */
export function DogShop({ onItems, onOffline, onToast }: { onItems?: (items: InventoryItem[]) => void; onOffline: () => void; onToast?: (toast: Toast) => void }) {
  const [dogs, setDogs] = useState<DogsResponse | null>(null);
  const [gold, setGold] = useState<number | null>(null);
  const [coat, setCoat] = useState<DogCoat>("blenheim");
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  const load = () =>
    Promise.all([getDogs(), getInventory()])
      .then(([d, items]) => {
        setDogs(d);
        setGold(items.find((i) => i.itemId === "gold")?.quantity ?? 0);
      })
      .catch(onOffline);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once on open
  }, []);

  if (!dogs || gold === null) return null;
  const empty = dogs.kennels.flatMap((k) => k.dogs).filter((d) => d === null).length;
  const why = empty === 0 ? DOGS_SAY.noBed : gold < DOG_PRICE ? `You need ${peachies(DOG_PRICE)}` : null;

  const buy = async () => {
    setAsking(false);
    if (busy) return;
    setBusy(true);
    try {
      const answer = await buyDog(coat);
      if (answer.kind === "done") {
        const { items, dog } = answer.answer;
        setDogs(answer.answer);
        setGold(items.find((i) => i.itemId === "gold")?.quantity ?? 0);
        onItems?.(items);
        setSaid(fill(DOGS_SAY.daisyBought, dog.name));
        onToast?.({ icon: dogPicture(dog.coat), text: `${dog.name} moved into Kennel ${dog.kennel}` });
      } else {
        setSaid(answer.message);
        await load();
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <section aria-labelledby="animals-cavaliers" className="mt-4 flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
      <h2 id="animals-cavaliers" className="font-rounded text-lg font-bold">
        Cavaliers
      </h2>
      <p className="text-sm text-bark/80">{DOGS_SAY.daisyShop}</p>
      <div role="radiogroup" aria-label="Coat" className="grid grid-cols-2 gap-2">
        {(["blenheim", "black-tan"] as const).map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={coat === c}
            onClick={() => setCoat(c)}
            className={`flex min-h-11 flex-col items-center gap-1 rounded-2xl p-2 font-semibold ${coat === c ? "bg-peach-100 ring-2 ring-peach-600" : "bg-white ring-1 ring-peach-100"}`}
          >
            <img src={dogPicture(c)} alt="" width={64} height={64} className="h-16 w-16" />
            {COAT_NAME[c]}
          </button>
        ))}
      </div>
      <p className="text-sm text-bark/70">{peachies(DOG_PRICE)} · sleeps in a kennel</p>
      {(said ?? why) && (
        <p data-testid="dog-says" role="status" className="rounded-2xl bg-peach-100 p-3 font-semibold">
          {said ?? why}
        </p>
      )}
      <button type="button" disabled={busy || why !== null} onClick={() => setAsking(true)} className={primary}>
        Buy a Cavalier
      </button>
      {asking && (
        <ConfirmDialog
          tone="normal"
          title={`Buy a ${COAT_NAME[coat]} Cavalier for ${peachies(DOG_PRICE)}?`}
          text="They'll move into your first kennel with room."
          confirmLabel="Buy"
          cancelLabel="Not now"
          onConfirm={() => void buy()}
          onCancel={() => setAsking(false)}
        />
      )}
    </section>
  );
}

const FILL_FEED = balance.animals.troughFeed;
const FILL_ENERGY = balance.animals.fillEnergy;

/** DOGUI-9: a dog's state in words, like a cow's. */
const dogState = (dog: Dog) => (dog.wentToday ? "Back from today's adventure" : dog.fed ? "Fed · ready for an adventure" : "Not fed last night");

/** The farm's Kennels page: each kennel with its dogs and trough, Send all, Fill all, and one dog's sheet to send it or rename it. */
export function DogsScreen({
  stats,
  items = null,
  chance,
  onStats,
  onItems,
  onOffline,
  onToast,
  onDaisy,
  random = Math.random,
}: {
  stats: PlayerStats | undefined;
  /** The Bag, for DOG-8's Milk pail; unknown leaves it to the server. */
  items?: InventoryItem[] | null;
  /** The Ranching chance with the Milk pail in use, if known (ANIMAL-13). */
  chance?: number;
  onStats: (stats: PlayerStats) => void;
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
  onDaisy?: () => void;
  random?: () => number;
}) {
  const [dogs, setDogs] = useState<DogsResponse | null>(known<DogsResponse>("dogs"));
  // DS-15: what was last known shows at once; the buttons wait for the fresh answer.
  const [fresh, setFresh] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [refusal, setRefusal] = useState<string | null>(null);
  const [askingAll, setAskingAll] = useState(false);
  const [askingFill, setAskingFill] = useState(false);

  useEffect(() => {
    getDogs().then((d) => { setDogs(d); setFresh(true); }).catch(onOffline);
  }, [onOffline]);

  useEffect(() => {
    if (dogs) remember("dogs", dogs);
  }, [dogs]);
  const locked = busy || !fresh;
  const tools = useMyTools(items);

  if (!dogs) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Counting tails…
      </p>
    );
  }

  const all = dogs.kennels.flatMap((k) => k.dogs.filter((d) => d !== null));
  const waiting = all.filter((d) => !d.wentToday);
  const energy = stats?.energy.current ?? 0;
  const tired = energy < ADVENTURE_ENERGY;
  const noPail = ownsAny("milk-pail", tools) === false;
  const pail = inUse("milk-pail", tools);
  const unpicked = tools !== null && !noPail && !pail;
  // DOG-5: as many as energy and the pail in use cover, kennel 1 first.
  const going = waiting.slice(0, Math.min(pail?.usesLeft ?? (tools ? 0 : waiting.length), Math.floor(energy / ADVENTURE_ENERGY)));
  const allCost = going.length * ADVENTURE_ENERGY;
  const open = all.find((d) => d.id === openId) ?? null;
  const unfed = going.filter((d) => !d.fed).length;
  // DOGUI-10: as many troughs as the Feed and energy cover, like barns (ANIMALUI-4), but only where
  // a dog lives (DOG-9).
  const livedIn = (k: KennelView) => k.dogs.some((d) => d !== null);
  const empty = dogs.kennels.filter((k) => livedIn(k) && !k.trough);
  const feed = items?.find((i) => i.itemId === "feed")?.quantity ?? 0;
  const canFill = Math.min(empty.length, Math.floor(feed / FILL_FEED), Math.floor(energy / FILL_ENERGY));
  const troughs = (n: number) => `${n} ${n === 1 ? "trough" : "troughs"}`;
  const fillLabel =
    all.length === 0 ? "Fill all troughs · No dogs yet"
    : empty.length === 0 ? "Fill all troughs · Already full"
    : feed < FILL_FEED ? `Fill all troughs · Need ${FILL_FEED - feed} more Feed`
    : canFill === 0 ? `Fill all troughs · Need ${FILL_ENERGY - energy} more energy`
    : `Fill all troughs · ${canFill < empty.length ? `${canFill} of ` : ""}${troughs(empty.length)} · ${canFill * FILL_FEED} Feed · ${canFill * FILL_ENERGY} energy`;

  const back = (answer: AdventureResponse) => {
    setDogs(answer);
    onStats(answer.stats);
    onItems?.(answer.items);
    const named = new Map(all.map((d) => [d.id, d.name]));
    setLines(
      answer.adventures.map(({ dogId, found }) => {
        const who = named.get(dogId) ?? "Your dog";
        return found ? fill(pick(DOGS_SAY.found, random), who, itemName(found.itemId)) : fill(pick(DOGS_SAY.empty, random), who);
      }),
    );
    const finds = answer.adventures.flatMap((a) => (a.found ? [a.found] : []));
    if (finds.length === 1) onToast?.({ icon: itemIcon(finds[0]!.itemId), text: `+1 ${itemName(finds[0]!.itemId)}` });
    else if (finds.length > 1) onToast?.({ icon: itemIcon(finds[0]!.itemId), text: `${finds.length} finds` });
  };

  const send = async (go: () => ReturnType<typeof sendAllDogs>) => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await go();
      if (answer.kind === "done") back(answer.answer);
      else {
        setLines([answer.message]);
        setDogs(await getDogs());
      }
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  /** DOG-9: fill these kennels' troughs, one after another; a refusal stops and shows the server's words. */
  const fillTroughs = async (which: KennelView[]) => {
    if (busy) return;
    setBusy(true);
    try {
      let done = 0;
      let refused: string | null = null;
      for (const k of which) {
        const result = await fillKennelTrough(k.kennel);
        if (result.kind === "refused") {
          refused = result.message;
          setDogs(await getDogs());
          break;
        }
        done += 1;
        setDogs(result.answer);
        onStats(result.answer.stats);
        onItems?.(result.answer.items);
      }
      setLines(refused ? [refused] : [`${troughs(done)} filled.`]);
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <button type="button" disabled={locked || going.length === 0} onClick={() => setAskingAll(true)} className={primary}>
        {waiting.length === 0 && all.length > 0 ? "Send all · Everyone's been out today" : noPail ? "Send all · Need milk pail" : unpicked ? "Send all · Pick a milk pail" : waiting.length > 0 && going.length === 0 ? `Send all · Need ${ADVENTURE_ENERGY - energy} more energy` : `Send all · ${going.length < waiting.length ? `${going.length} of ` : ""}${waiting.length} dogs · ${allCost} energy`}
      </button>
      <button type="button" disabled={locked || canFill === 0} onClick={() => setAskingFill(true)} className={primary}>{fillLabel}</button>
      {lines.length > 0 && (
        <ul data-testid="adventure-lines" role="status" className="flex flex-col gap-1 rounded-2xl bg-peach-100 p-3 font-semibold">
          {lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      )}
      {noPail && all.length > 0 && (
        <div className="flex flex-col items-center gap-2 text-center">
          <p>{NO_PAIL}</p>
          {onDaisy && <button type="button" onClick={onDaisy} className={secondary}>Visit Daisy</button>}
        </div>
      )}
      {all.length > 0 && <ToolCard kind="milk-pail" items={items} noTool={NO_PAIL} onOffline={onOffline} />}
      {dogs.kennels.length === 0 && <p role="status" className="text-center text-stone-600">No kennels yet.</p>}
      {dogs.kennels.map((k) => (
        <section key={k.kennel} aria-labelledby={`kennel-${k.kennel}`} className="flex flex-col gap-3 rounded-2xl bg-peach-100/40 p-3">
          <h2 id={`kennel-${k.kennel}`} className="font-rounded text-lg font-bold">
            Kennel {k.kennel}
          </h2>
          <ul aria-label={`Dogs in Kennel ${k.kennel}`} className="grid grid-cols-2 gap-3">
            {k.dogs.map((dog, i) => (
              <li key={dog?.id ?? `empty-${i}`}>
                {dog ? (
                  <button
                    type="button"
                    aria-label={`${dog.name}, ${dog.wentToday ? "back from today's adventure" : dog.fed ? "fed, ready for an adventure" : "not fed last night"}`}
                    onClick={() => {
                      setOpenId(dog.id);
                      setName(dog.name);
                      setRefusal(null);
                    }}
                    className="flex h-full min-h-11 w-full flex-col items-center gap-1 rounded-2xl bg-card p-2 text-center shadow-sm active:bg-peach-100"
                  >
                    <img src={sleepingPicture(dog.coat)} alt="" width={72} height={72} className="h-18 w-18" />
                    <span className="font-rounded font-bold">{dog.name}</span>
                    <span className="text-xs text-bark/70">{dogState(dog)}</span>
                  </button>
                ) : (
                  <div className="flex h-full flex-col items-center gap-1 rounded-2xl bg-card/60 p-2 text-center">
                    <img src={dogBedIcon("empty")} alt="" width={72} height={72} className="h-18 w-18" />
                    <span className="font-semibold text-bark/70">Open spot</span>
                    <span className="text-xs text-bark/70">Daisy sells Cavaliers</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
            <img src={dogIcon(k.trough ? "trough-full" : "trough")} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
            <div className="flex-1">
              <h3 className="font-rounded text-lg font-bold">Feeding trough</h3>
              <p className="text-bark/70">{k.trough ? "Full: the dogs eat tonight" : livedIn(k) ? "Empty" : "No dogs live here yet"}</p>
            </div>
            <button
              type="button"
              aria-label={k.trough ? `Kennel ${k.kennel}'s trough is full` : `Fill Kennel ${k.kennel}'s trough`}
              disabled={locked || k.trough > 0 || !livedIn(k) || feed < FILL_FEED || energy < FILL_ENERGY}
              onClick={() => void fillTroughs([k])}
              className="min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600"
            >
              {k.trough ? "Full" : "Fill"}
            </button>
          </div>
        </section>
      ))}
      {all.length > 0 && (
        <p className="text-center text-sm text-bark/70">
          Fill takes {FILL_FEED} feed and {FILL_ENERGY} energy, and feeds every dog in that kennel. A fed dog finds something {chance ? `${chance}% of the time (your Ranching chance)` : "at your Ranching chance"}. An unfed one never does.
        </p>
      )}

      {onDaisy && <button type="button" onClick={onDaisy} className={secondary}>Visit Daisy to buy a dog</button>}

      {askingAll && (
        <ConfirmDialog
          tone="normal"
          title="Send all dogs on adventures?"
          text={`Send ${going.length}${going.length < waiting.length ? ` of ${waiting.length}` : ""} ${waiting.length === 1 ? "dog" : "dogs"} for ${allCost} energy?${unfed > 0 ? ` ${unfed} ${unfed === 1 ? "wasn't" : "weren't"} fed and won't find anything.` : ""}`}
          confirmLabel="Send all"
          cancelLabel="Not now"
          onConfirm={() => { setAskingAll(false); void send(sendAllDogs); }}
          onCancel={() => setAskingAll(false)}
        />
      )}

      {askingFill && (
        <ConfirmDialog
          tone="normal"
          title="Fill all troughs?"
          text={fillLabel}
          confirmLabel="Fill all"
          cancelLabel="Not now"
          onConfirm={() => { setAskingFill(false); void fillTroughs(empty.slice(0, canFill)); }}
          onCancel={() => setAskingFill(false)}
        />
      )}

      {open && (
        <Sheet labelledBy="dog-title" onClosed={() => setOpenId(null)}>
          {(close) => (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <img src={dogPicture(open.coat)} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
                <div>
                  <h2 id="dog-title" className="font-rounded text-xl font-bold">
                    {open.name}
                  </h2>
                  <p className="text-bark/70">{COAT_NAME[open.coat]} Cavalier</p>
                  <p className="text-bark/70">{dogState(open)}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={locked || open.wentToday || tired || noPail || unpicked}
                onClick={() => {
                  close();
                  void send(() => sendDog(open.id));
                }}
                className={primary}
              >
                {open.wentToday ? fill(DOGS_SAY.alreadyWent, open.name) : `Go on an adventure (${ADVENTURE_ENERGY} energy)`}
              </button>
              <NameField
                id="dog-name"
                label="Name"
                value={name}
                onChange={(v) => {
                  setName(v);
                  setRefusal(null);
                }}
                refusal={refusal}
              />
              <button
                type="button"
                disabled={locked || name === open.name || typedNameError(name) !== null || refusal !== null}
                onClick={async () => {
                  if (busy) return;
                  setBusy(true);
                  try {
                    const result = await nameDog(open.id, name);
                    if (result.kind === "done") setDogs(result.answer);
                    else setRefusal(result.message);
                    setBusy(false);
                  } catch {
                    onOffline();
                  }
                }}
                className={secondary}
              >
                Save name
              </button>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
