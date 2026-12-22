import type { FarmersResponse } from "@shared/types";
import { useEffect, useState } from "react";
import { getFarmers, newFarmer, switchFarmer } from "../api";
import { characterIcon } from "../icons";
import { restart } from "../pwa/restart";

// Who's playing, docs/design/account.md (ACCOUNT-19 to ACCOUNT-22): this passkey's farmers, two to a
// row, and a tile for a new one. From Settings, and after signing in with more than one.

export default function FarmerPicker({
  title,
  onOffline,
  onStay,
}: {
  /** A heading, where the page has none of its own. */
  title?: string;
  onOffline: () => void;
  /** Tapping the farmer already being played, when nothing needs to reopen. */
  onStay?: () => void;
}) {
  const [list, setList] = useState<FarmersResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getFarmers()
      .then((l) => live && setList(l))
      .catch(() => live && onOffline());
    return () => {
      live = false;
    };
  }, [onOffline]);

  // The tiles stay busy until the page opens again (DS-16).
  const run = async (action: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setRefusal(null);
    try {
      const refused = await action();
      if (refused === null) return restart();
      setRefusal(refused);
      setBusy(false);
    } catch {
      onOffline();
    }
  };

  const tile = "flex h-full min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl bg-card p-3 text-center shadow-sm active:bg-peach-100 disabled:opacity-60";
  return (
    <section className="flex flex-col gap-4">
      {title && <h2 className="pt-4 text-center font-rounded text-2xl font-bold">{title}</h2>}
      {!list ? (
        <p role="status" className="pt-5 text-center text-stone-600">
          Calling the farmers…
        </p>
      ) : (
        <ul aria-label="Farmers" className="grid grid-cols-2 gap-3">
          {list.farmers.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                disabled={busy}
                aria-current={f.current && onStay ? "true" : undefined}
                onClick={() => (f.current && onStay ? onStay() : void run(() => switchFarmer(f.id)))}
                className={`${tile} ${f.current && onStay ? "ring-4 ring-peach-600" : "ring-1 ring-peach-100"}`}
              >
                <img src={characterIcon(f.iconId)} alt="" width={96} height={96} className="h-24 w-24 rounded-2xl bg-peach-100" />
                <span className="font-rounded font-bold leading-tight [overflow-wrap:anywhere]">{f.userName}</span>
                <span className="text-sm leading-tight text-bark/70 [overflow-wrap:anywhere]">{f.farmName ?? "Farm not set up yet"}</span>
                <span className="text-sm text-bark/70">{f.current && onStay ? "Playing now" : `Level ${f.level}`}</span>
              </button>
            </li>
          ))}
          {list.farmers.length < list.max && (
            <li>
              <button type="button" disabled={busy} onClick={() => void run(newFarmer)} className={`${tile} justify-center ring-1 ring-peach-100`}>
                <span aria-hidden="true" className="flex h-24 w-24 items-center justify-center rounded-2xl bg-peach-100 text-5xl text-peach-600">
                  +
                </span>
                <span className="font-rounded font-bold">New farmer</span>
              </button>
            </li>
          )}
        </ul>
      )}
      {refusal && (
        <p role="alert" className="text-center font-semibold text-peach-600">
          {refusal}
        </p>
      )}
      <p className="text-center text-sm text-bark/70">Each farmer has their own farm, bag, Peachies and skills.</p>
    </section>
  );
}
