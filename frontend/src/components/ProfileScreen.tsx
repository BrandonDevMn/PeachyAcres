import type { Character } from "@shared/types";
import { ICON_IDS } from "@shared/icons";
import { useState } from "react";
import { suggestName, updateCharacter } from "../api";
import { characterIcon } from "../icons";
import { iconLabel } from "./CharacterScreen";
import NameField, { typedNameError } from "./NameField";

// The Profile content, docs/specs/010-profile.md rules 2 and 3 (after the back row). Nothing
// changes on the server until a Save; the server checks the name (spec 047: typed names). The
// farm is edited on the Farm page (spec 049).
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
  const [refusal, setRefusal] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const changed = name !== player.userName || icon !== player.iconId;


  const suggest = async (get: () => Promise<string>, set: (v: string) => void) => {
    setBusy(true);
    try {
      set(await get());
    } catch {
      onOffline();
      return;
    }
    setBusy(false);
  };

  const save = async () => {
    if (typedNameError(name)) return;
    setBusy(true);
    setSaved(false);
    let result: Awaited<ReturnType<typeof updateCharacter>>;
    try {
      result = await updateCharacter(name, icon);
    } catch {
      onOffline();
      return;
    }
    if ("saved" in result) {
      onSaved(result.saved);
      setName(result.saved.userName);
      setSaved(true);
    } else setRefusal(result.refused);
    setBusy(false);
  };

  const primary = "min-h-11 min-w-11 w-full rounded-xl bg-peach-600 px-6 text-base font-semibold text-white active:bg-peach-500 disabled:opacity-50";

  return (
    <section className="flex flex-col items-center gap-4 text-center">
      <NameField
        id="profile-name"
        label="Your name"
        value={name}
        onChange={(v) => {
          setName(v);
          setRefusal(null);
          setSaved(false);
        }}
        onDice={() => void suggest(suggestName, (v) => {
          setName(v);
          setRefusal(null);
          setSaved(false);
        })}
        diceLabel="Suggest a name"
        busy={busy}
        refusal={refusal}
      />
      {saved && (
        <p role="status" className="text-peach-600">
          Saved.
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
                setSaved(false);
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
      <button type="button" disabled={busy || !changed || typedNameError(name) !== null || refusal !== null} onClick={save} className={primary}>
        Save changes
      </button>
    </section>
  );
}
