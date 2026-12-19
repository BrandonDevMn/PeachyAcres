import { FARM_ICONS } from "@shared/farm-icons";
import { useEffect, useState } from "react";
import { saveFarm, suggestFarmName } from "../api";
import { farmIcon } from "../icons";

// Farm setup, docs/specs/004-farm-setup.md. Shown after character creation to a farm that is not
// set up. The server makes every name; the player rerolls and picks a picture (looks only).

export default function FarmScreen({ onDone, onOffline }: { onDone: () => void; onOffline: () => void }) {
  const [name, setName] = useState<string | null>(null);
  const [icon, setIcon] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reroll = async () => {
    setBusy(true);
    try {
      setName(await suggestFarmName());
    } catch {
      onOffline();
      return;
    }
    setBusy(false);
  };

  useEffect(() => {
    void reroll();
    // Only on the first visit to the screen.
  }, []);

  const save = async () => {
    if (!name || !icon) return;
    setBusy(true);
    try {
      await saveFarm(name, icon);
    } catch {
      onOffline();
      return;
    }
    onDone();
  };

  return (
    <section className="flex flex-col items-center gap-4 text-center">
      <p className="text-sm font-semibold text-bark/70">Step 2 of 2</p>
      <h2 className="-mt-3 font-rounded text-2xl font-bold">Choose your farm</h2>
      {icon && (
        // Spec 034 rule 3: your choice, big, with its look's name.
        <div data-testid="chosen" className="flex flex-col items-center gap-1">
          <img src={farmIcon(icon)} alt="" width={128} height={128} className="h-32 w-32 rounded-3xl bg-peach-100 shadow-md" />
          <span className="text-sm font-semibold">{FARM_ICONS.find((f) => f.id === icon)?.label}</span>
        </div>
      )}
      <div className="flex flex-col items-center gap-2">
        <p aria-live="polite" aria-label="Your farm's name" className="text-2xl font-semibold text-peach-600">
          {name ?? <span data-testid="name-placeholder" className="inline-block h-7 w-48 animate-pulse rounded-lg bg-peach-100 align-middle" />}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={reroll}
          className="min-h-11 min-w-11 rounded-xl border-2 border-peach-600 bg-white px-5 font-semibold text-peach-600 disabled:opacity-50"
        >
          New name
        </button>
      </div>
      <ul aria-label="Pick your farm" className="grid w-full grid-cols-2 gap-3">
        {FARM_ICONS.map(({ id, label }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={icon === id}
              onClick={() => setIcon(id)}
              className={`relative flex min-h-11 min-w-11 w-full flex-col items-center gap-1 rounded-2xl p-1.5 ${
                icon === id ? "bg-peach-100 ring-4 ring-peach-600" : "ring-1 ring-peach-100"
              }`}
            >
              <img src={farmIcon(id)} alt="" width={144} height={144} className="block aspect-square w-full rounded-[12%] bg-peach-100" />
              <span className="pb-1 text-sm font-semibold">{label}</span>
              {/* Spec 034 rule 3: a check on the chosen tile. */}
                {icon === id && (
                  <span aria-hidden="true" data-testid="chosen-check" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-peach-600 text-sm font-bold text-white ring-2 ring-white">
                    ✓
                  </span>
                )}
            </button>
          </li>
        ))}
      </ul>
      {/* Spec 034 rule 4: always reachable. */}
      <div data-testid="setup-action" className="sticky bottom-[calc(-1*(env(safe-area-inset-bottom)+1rem))] -mx-4 w-[calc(100%+2rem)] bg-cream px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-2">
        <button
          type="button"
          disabled={busy || !name || !icon}
          onClick={save}
          className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 text-base font-semibold text-white active:bg-peach-500 disabled:opacity-50"
        >
          Move in
        </button>
      </div>
    </section>
  );
}
