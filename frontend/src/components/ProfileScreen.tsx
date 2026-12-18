import type { Character } from "@shared/types";
import { ICON_IDS } from "@shared/icons";
import { useState } from "react";
import { suggestName, updateCharacter } from "../api";
import { characterIcon } from "../icons";
import { TAKEN_MESSAGE, iconLabel } from "./CharacterScreen";

// The Profile content, docs/specs/010-profile.md rules 2 and 3 (after the back row). Nothing
// changes on the server until "Save changes"; the server checks the name.
export default function ProfileScreen({
  player,
  onSaved,
  onOffline,
}: {
  player: Character;
  onSaved: (character: Character) => void;
  onOffline: () => void;
}) {
  const [name, setName] = useState(player.userName);
  const [icon, setIcon] = useState(player.iconId);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "saved" | "taken"; text: string } | null>(null);
  const changed = name !== player.userName || icon !== player.iconId;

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

  const save = async () => {
    setBusy(true);
    setMessage(null);
    let result: Awaited<ReturnType<typeof updateCharacter>>;
    try {
      result = await updateCharacter(name, icon);
    } catch {
      onOffline();
      return;
    }
    if ("saved" in result) {
      onSaved(result.saved);
      setMessage({ kind: "saved", text: "Saved." });
    } else {
      if (result.taken) setName(result.taken);
      else await reroll();
      setMessage({ kind: "taken", text: TAKEN_MESSAGE });
    }
    setBusy(false);
  };

  return (
    <section className="flex flex-col items-center gap-4 text-center">
      <div className="flex flex-col items-center gap-2">
        <p aria-live="polite" aria-label="Your name" className="text-2xl font-semibold text-peach-600">
          {name}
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
        <p role={message.kind === "saved" ? "status" : "alert"} className="text-peach-600">
          {message.text}
        </p>
      )}
      <ul aria-label="Pick your icon" className="grid w-full grid-cols-4 gap-2">
        {ICON_IDS.map((id) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={icon === id}
              aria-label={iconLabel(id)}
              onClick={() => {
                setIcon(id);
                setMessage(null);
              }}
              className={`block min-h-11 min-w-11 w-full overflow-hidden rounded-2xl ring-offset-2 ${
                icon === id ? "ring-4 ring-peach-600" : "ring-1 ring-peach-100"
              }`}
            >
              <img src={characterIcon(id)} alt="" width={72} height={72} className="block aspect-square w-full bg-peach-100" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={busy || !changed}
        onClick={save}
        className="min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 text-base font-semibold text-white active:bg-peach-500 disabled:opacity-50"
      >
        Save changes
      </button>
    </section>
  );
}
