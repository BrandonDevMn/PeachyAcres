import type { InventoryItem } from "@shared/items";
import type { BarnsResponse, Cow, PlayerStats } from "@shared/types";
import { useEffect, useState } from "react";
import { fillTrough, getBarns, milkAll, milkCow, moveCow, nameCow } from "../api";
import { animalIcon, barnIcon, itemIcon, menuIcon } from "../icons";
import MenuItemRow from "./MenuItemRow";
import NameField, { typedNameError } from "./NameField";
import Sheet from "./Sheet";
import type { Toast } from "./Toasts";

// Barns, docs/specs/045-carpenter-and-barns.md and 048-livestock.md: the list on the farm, and one
// barn's page: Milk all, the 4 stalls, and the trough. Tapping a cow opens Milk, Rename and Move.

const filled = (stalls: readonly unknown[]) => stalls.filter((s) => s !== null).length;

export function BarnsScreen({ onOpen, onOffline }: { onOpen: (barn: number) => void; onOffline: () => void }) {
  const [list, setList] = useState<BarnsResponse | null>(null);
  useEffect(() => {
    getBarns().then(setList).catch(onOffline);
  }, [onOffline]);
  if (!list) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Opening the barn doors…
      </p>
    );
  }
  return (
    <ul aria-label="Your barns" className="flex flex-col gap-3">
      {list.barns.map((b) => (
        <li key={b.barn}>
          <MenuItemRow iconSrc={menuIcon("barns")} name={`Barn ${b.barn}`} description={`${filled(b.stalls)} of ${b.stalls.length} stalls`} onClick={() => onOpen(b.barn)} />
        </li>
      ))}
    </ul>
  );
}

/** How a cow is doing today, in a few words. */
export function cowState(cow: Cow): string {
  if (cow.milkedToday) return "Milked today";
  return cow.fed ? "Fed · ready to milk" : "Not fed last night";
}

export function BarnScreen({
  barn,
  onStats,
  onItems,
  onOffline,
  onToast,
}: {
  barn: number;
  onStats?: (stats: PlayerStats) => void;
  onItems?: (items: InventoryItem[]) => void;
  onOffline: () => void;
  onToast?: (toast: Toast) => void;
}) {
  const [list, setList] = useState<BarnsResponse | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [refusal, setRefusal] = useState<string | null>(null);

  useEffect(() => {
    getBarns().then(setList).catch(onOffline);
  }, [onOffline]);

  const view = list?.barns.find((b) => b.barn === barn);
  if (!list || !view) {
    return (
      <p role="status" className="pt-5 text-center text-stone-600">
        Opening the barn doors…
      </p>
    );
  }

  const cows = view.stalls.filter((s): s is Cow => s !== null);
  const toMilk = cows.filter((c) => !c.milkedToday).length;
  const open = cows.find((c) => c.id === openId) ?? null;
  const roomIn = list.barns.filter((b) => b.barn !== barn && filled(b.stalls) < b.stalls.length).map((b) => b.barn);
  const primary = "min-h-11 min-w-11 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:bg-stone-300 disabled:text-stone-600";
  const secondary = "min-h-11 min-w-11 rounded-xl border-2 border-peach-600 bg-white px-3 font-semibold text-peach-600 disabled:opacity-50";

  /** Runs one action; a refusal shows the server's words and re-reads the barns. */
  const run = async <T extends BarnsResponse>(
    action: () => Promise<{ kind: "done"; answer: T } | { kind: "refused"; message: string }>,
    after: (answer: T) => void,
  ): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    try {
      const result = await action();
      if (result.kind === "done") {
        setList(result.answer);
        after(result.answer);
      } else {
        setMessage(result.message);
        setList(await getBarns());
      }
      setBusy(false);
      return result.kind === "done";
    } catch {
      onOffline();
      return false;
    }
  };

  const milked = (answer: { milked: { cowId: string; milk: boolean }[]; stats: PlayerStats; items: InventoryItem[] }) => {
    onStats?.(answer.stats);
    onItems?.(answer.items);
    const got = answer.milked.filter((m) => m.milk).length;
    if (answer.milked.length === 0) setMessage("Everyone's been milked today.");
    else if (got > 0) {
      setMessage(answer.milked.length === 1 ? "Fresh milk!" : `${got} of ${answer.milked.length} cows gave milk.`);
      onToast?.({ icon: itemIcon("milk"), text: `+${got} Milk` });
    } else setMessage(answer.milked.length === 1 ? "No milk this time." : "No milk this time.");
  };

  return (
    <div className="flex flex-col gap-4">
      <button type="button" disabled={busy || toMilk === 0} onClick={() => void run(() => milkAll(barn), milked)} className={`${primary} w-full`}>
        {toMilk === 0 ? "Milk all" : `Milk all (${toMilk} energy)`}
      </button>
      {message && (
        <p role="status" className="text-center font-semibold text-peach-600">
          {message}
        </p>
      )}

      <ul aria-label="Stalls" className="grid grid-cols-2 gap-3">
        {view.stalls.map((cow, i) =>
          cow ? (
            <li key={cow.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(cow.id);
                  setName(cow.name);
                  setRefusal(null);
                }}
                className="flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl bg-card p-3 shadow-sm"
              >
                <img src={animalIcon("cow")} alt="" width={96} height={96} className="h-24 w-24 rounded-xl bg-peach-100" />
                <span className="font-semibold">{cow.name}</span>
                <span className="text-sm text-bark/70">{cowState(cow)}</span>
              </button>
            </li>
          ) : (
            <li key={`empty-${i}`} className="flex flex-col items-center gap-1 rounded-2xl bg-card p-3 shadow-sm">
              <img src={barnIcon("stall")} alt="" width={96} height={96} className="h-24 w-24 rounded-xl bg-peach-100" />
              <span className="font-semibold">Stall {i + 1}</span>
              <span className="text-sm text-bark/70">Empty stall</span>
            </li>
          ),
        )}
      </ul>

      <section aria-labelledby="trough" className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <img src={barnIcon(view.trough ? "trough-full" : "trough")} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
        <div className="flex-1">
          <h2 id="trough" className="font-rounded text-lg font-bold">
            Feeding trough
          </h2>
          <p className="text-bark/70">{view.trough ? "Full: the cows eat tonight" : "Empty"}</p>
        </div>
        <button
          type="button"
          disabled={busy || view.trough > 0}
          onClick={() =>
            void run(
              () => fillTrough(barn),
              (answer) => {
                onStats?.(answer.stats);
                onItems?.(answer.items);
                setMessage(null);
              },
            )
          }
          className={primary}
        >
          Fill
        </button>
      </section>
      <p className="text-center text-sm text-bark/70">Fill takes 1 feed and 1 energy. A fed cow gives milk half the time.</p>

      {open && (
        <Sheet labelledBy="cow-title" onClosed={() => setOpenId(null)}>
          {(close) => (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <img src={animalIcon("cow")} alt="" width={64} height={64} className="h-16 w-16 rounded-xl bg-peach-100" />
                <div>
                  <h2 id="cow-title" className="font-rounded text-xl font-bold">
                    {open.name}
                  </h2>
                  <p className="text-bark/70">{cowState(open)}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy || open.milkedToday}
                onClick={() => void run(() => milkCow(open.id), (a) => {
                  milked(a);
                  close();
                })}
                className={primary}
              >
                {open.milkedToday ? "Milked today" : "Milk (1 energy)"}
              </button>
              <NameField
                id="cow-name"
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
                disabled={busy || name === open.name || typedNameError(name) !== null || refusal !== null}
                onClick={async () => {
                  if (busy) return;
                  setBusy(true);
                  try {
                    const result = await nameCow(open.id, name);
                    if (result.kind === "done") {
                      setList(result.answer);
                      setMessage(`${result.answer.barns.find((b) => b.barn === barn)?.stalls.find((s) => s?.id === open.id)?.name ?? name} it is!`);
                    } else setRefusal(result.message);
                    setBusy(false);
                  } catch {
                    onOffline();
                  }
                }}
                className={secondary}
              >
                Save name
              </button>
              {roomIn.length > 0 ? (
                <ul aria-label="Move to" className="flex flex-col gap-2">
                  {roomIn.map((b) => (
                    <li key={b}>
                      <button type="button" disabled={busy} onClick={() => void run(() => moveCow(open.id, b), () => close())} className={`${secondary} w-full`}>
                        Move to Barn {b}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-bark/70">No other barn has room to move to.</p>
              )}
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
