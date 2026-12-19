import { ICON_IDS } from "@shared/icons";
import { useEffect, useState } from "react";
import { saveCharacter, suggestName } from "../api";
import { characterIcon } from "../icons";

// Character creation, docs/specs/003-character-creation.md. Shown to a signed-in farm that has
// no character yet. The server makes every name; the player only rerolls and picks an icon.

export const TAKEN_MESSAGE = "That name was just taken. Here is a new one.";

/** "plague-doctor" -> "Plague doctor", for the icon's accessible name. */
export function iconLabel(id: string): string {
  const words = id.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export default function CharacterScreen({ onDone, onOffline }: { onDone: () => void; onOffline: () => void }) {
  const [name, setName] = useState<string | null>(null);
  const [icon, setIcon] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const reroll = async () => {
    setBusy(true);
    setMessage(null);
    try {
      setName(await suggestName());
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
    setMessage(null);
    let result: Awaited<ReturnType<typeof saveCharacter>>;
    try {
      result = await saveCharacter(name, icon);
    } catch {
      onOffline();
      return;
    }
    if ("saved" in result) {
      onDone();
      return;
    }
    if (result.taken) setName(result.taken);
    else await reroll();
    setMessage(TAKEN_MESSAGE);
    setBusy(false);
  };

  return (
    <section className="flex flex-col items-center gap-4 text-center">
      <p className="text-sm font-semibold text-bark/70">Step 1 of 2</p>
      <h2 className="-mt-3 font-rounded text-2xl font-bold">Create your character</h2>
      {icon && (
        // Spec 034 rule 3: your choice, big.
        <img data-testid="chosen" src={characterIcon(icon)} alt="" width={128} height={128} className="h-32 w-32 rounded-3xl bg-peach-100 shadow-md" />
      )}
      <div className="flex flex-col items-center gap-2">
        <p aria-live="polite" aria-label="Your name" className="text-2xl font-semibold text-peach-600">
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
      {message && (
        <p role="alert" className="text-peach-600">
          {message}
        </p>
      )}
      <ul aria-label="Pick your icon" className="grid w-full grid-cols-4 gap-2">
        {ICON_IDS.map((id) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={icon === id}
              aria-label={iconLabel(id)}
              onClick={() => setIcon(id)}
              className={`relative block min-h-11 min-w-11 w-full overflow-hidden rounded-2xl ring-offset-2 ${
                icon === id ? "ring-4 ring-peach-600" : "ring-1 ring-peach-100"
              }`}
            >
              <img src={characterIcon(id)} alt="" width={72} height={72} className="block aspect-square w-full bg-peach-100" />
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
          Start farming
        </button>
      </div>
    </section>
  );
}
