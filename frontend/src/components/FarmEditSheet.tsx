import { FARM_ICONS } from "@shared/farm-icons";
import type { FarmProfile } from "@shared/types";
import { useState } from "react";
import { renameFarm, suggestFarmName } from "../api";
import { farmIcon } from "../icons";
import NameField, { typedNameError } from "./NameField";
import Sheet from "./Sheet";

// Edit your farm, docs/design/player.md: the name (docs/design/player.md's box and dice) and the picture,
// from the Farm page's banner. Nothing changes until Save; Cancel or a tap outside changes nothing.

export default function FarmEditSheet({
  farm,
  onSaved,
  onClosed,
  onOffline,
}: {
  farm: FarmProfile;
  onSaved: (farm: FarmProfile) => void;
  onClosed: () => void;
  onOffline: () => void;
}) {
  const [name, setName] = useState(farm.name);
  const [icon, setIcon] = useState(farm.iconId);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const changed = name !== farm.name || icon !== farm.iconId;

  return (
    <Sheet labelledBy="edit-farm-title" onClosed={onClosed}>
      {(close) => {
        const dice = async () => {
          setBusy(true);
          try {
            setName(await suggestFarmName());
            setRefusal(null);
          } catch {
            onOffline();
            return;
          }
          setBusy(false);
        };
        const save = async () => {
          if (typedNameError(name)) return;
          setBusy(true);
          let result: Awaited<ReturnType<typeof renameFarm>>;
          try {
            result = await renameFarm(name, icon);
          } catch {
            onOffline();
            return;
          }
          setBusy(false);
          if ("saved" in result) {
            onSaved(result.saved);
            close();
          } else setRefusal(result.refused);
        };
        return (
          <div className="flex flex-col gap-4">
            <h2 id="edit-farm-title" className="font-rounded text-xl font-bold">
              Edit your farm
            </h2>
            <NameField
              id="edit-farm-name"
              label="Your farm's name"
              value={name}
              onChange={(v) => {
                setName(v);
                setRefusal(null);
              }}
              onDice={() => void dice()}
              diceLabel="Suggest a farm name"
              busy={busy}
              refusal={refusal}
            />
            <ul aria-label="Pick your farm" className="grid grid-cols-4 gap-2">
              {FARM_ICONS.map(({ id, label }) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={icon === id}
                    aria-label={label}
                    onClick={() => setIcon(id)}
                    className={`block min-h-11 min-w-11 w-full overflow-hidden rounded-xl ${icon === id ? "ring-4 ring-peach-600" : "ring-1 ring-peach-100"}`}
                  >
                    <img src={farmIcon(id)} alt="" width={72} height={72} className="block aspect-square w-full bg-peach-100" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <button type="button" onClick={close} className="min-h-11 min-w-11 flex-1 rounded-xl border-2 border-peach-600 bg-white px-3 font-semibold text-peach-600">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !changed || typedNameError(name) !== null || refusal !== null}
                onClick={() => void save()}
                className="min-h-11 min-w-11 flex-1 rounded-xl bg-peach-600 px-3 font-semibold text-white active:bg-peach-500 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        );
      }}
    </Sheet>
  );
}
