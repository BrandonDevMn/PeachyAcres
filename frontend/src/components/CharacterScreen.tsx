import { ICON_IDS } from "@shared/icons";
import { useEffect, useState } from "react";
import { saveCharacter, suggestName } from "../api";
import { characterIcon } from "../icons";
import NameField, { typedNameError } from "./NameField";

// Character creation, docs/design/player.md. Shown to a signed-in farm that has
// no character yet. Since docs/design/player.md the player types a name or takes the dice's suggestion.

/** "plague-doctor" -> "Plague doctor", for the icon's accessible name. */
export function iconLabel(id: string): string {
  const words = id.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export default function CharacterScreen({
  onDone,
  onOffline,
  onBack,
}: {
  onDone: () => void;
  onOffline: () => void;
  /** docs/design/account.md: back to the passkey's other farmers, when there are any. */
  onBack?: () => void;
}) {
  const [name, setName] = useState<string | null>(null);
  const [icon, setIcon] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // docs/design/player.md: the server's refusal of the name, until it changes.
  const [refusal, setRefusal] = useState<string | null>(null);

  const reroll = async () => {
    setBusy(true);
    setRefusal(null);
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
    if (!name || !icon || typedNameError(name)) return;
    setBusy(true);
    setRefusal(null);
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
    setRefusal(result.refused);
    setBusy(false);
  };

  return (
    <section className="flex flex-col items-center gap-4 text-center">
      {onBack && (
        <button type="button" onClick={onBack} className="min-h-11 min-w-11 self-start rounded-xl px-2 font-semibold text-peach-600 active:bg-peach-100">
          <span aria-hidden="true">‹ </span>Back to your farmers
        </button>
      )}
      <p className="text-sm font-semibold text-bark/70">Step 1 of 2</p>
      <h2 className="-mt-3 font-rounded text-2xl font-bold">Create your character</h2>
      {icon && (
        // ONBOARD-4: your choice, big.
        <img data-testid="chosen" src={characterIcon(icon)} alt="" width={128} height={128} className="h-32 w-32 rounded-3xl bg-peach-100 shadow-md" />
      )}
      <NameField
        id="character-name"
        label="Your name"
        value={name}
        onChange={(v) => {
          setName(v);
          setRefusal(null);
        }}
        onDice={() => void reroll()}
        diceLabel="Suggest a name"
        busy={busy}
        refusal={refusal}
      />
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
                {/* ONBOARD-4: a check on the chosen tile. */}
                {icon === id && (
                  <span aria-hidden="true" data-testid="chosen-check" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-peach-600 text-sm font-bold text-white ring-2 ring-white">
                    ✓
                  </span>
                )}
            </button>
          </li>
        ))}
      </ul>
      {/* ONBOARD-5: always reachable. */}
      <div data-testid="setup-action" className="sticky bottom-[calc(-1*(env(safe-area-inset-bottom)+1rem))] -mx-4 w-[calc(100%+2rem)] bg-cream px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-2">
        <button
          type="button"
          disabled={busy || !name || !icon || typedNameError(name) !== null || refusal !== null}
          onClick={save}
          className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 text-base font-semibold text-white active:bg-peach-500 disabled:opacity-50"
        >
          Start farming
        </button>
      </div>
    </section>
  );
}
