import type { Character, FarmProfile } from "@shared/types";
import { type ReactNode, useState } from "react";
import { renameFarm, suggestFarmName, suggestName, updateCharacter } from "../api";
import { CHARACTER_PICTURES } from "./CharacterScreen";
import EditCard from "./EditCard";
import { FARM_PICTURES } from "./FarmScreen";

// Your character's card on Profile (docs/design/account.md ACCOUNT-6 to ACCOUNT-8) and your farm's on the
// farm page (docs/design/player.md PLAYER-8), each edited with its two pencils.

/** Runs a save: null when it's saved, else the server's words. A failed call goes offline. */
function saver<T>(send: () => Promise<{ saved: T } | { refused: string }>, onSaved: (saved: T) => void, onOffline: () => void): Promise<string | null> {
  return send().then(
    (result) => {
      if ("refused" in result) return result.refused;
      onSaved(result.saved);
      return null;
    },
    () => {
      onOffline();
      return "";
    },
  );
}

const Saved = () => <p role="status" className="text-center text-peach-600">Saved.</p>;

export function CharacterCard({ player, onSaved, onOffline, children }: { player: Character; onSaved: (character: Character) => void; onOffline: () => void; children?: ReactNode }) {
  const [saved, setSaved] = useState(false);
  const save = (name: string, iconId: string) => saver(() => updateCharacter(name, iconId), (c) => { onSaved(c); setSaved(true); }, onOffline);
  return (
    <>
      <EditCard testId="character-card" whose="your" name={player.userName} iconId={player.iconId} pictures={CHARACTER_PICTURES} suggest={suggestName} diceLabel="Suggest a name" onName={(v) => save(v, player.iconId)} onPicture={(id) => save(player.userName, id)} onOffline={onOffline}>
        {children}
      </EditCard>
      {saved && <Saved />}
    </>
  );
}

export function FarmCard({ farm, onSaved, onOffline }: { farm: FarmProfile; onSaved: (farm: FarmProfile) => void; onOffline: () => void }) {
  const [saved, setSaved] = useState(false);
  const save = (name: string, iconId: string) => saver(() => renameFarm(name, iconId), (f) => { onSaved(f); setSaved(true); }, onOffline);
  return (
    <>
      <EditCard testId="farm-card" whose="your farm's" name={farm.name} iconId={farm.iconId} pictures={FARM_PICTURES} suggest={suggestFarmName} diceLabel="Suggest a farm name" onName={(v) => save(v, farm.iconId)} onPicture={(id) => save(farm.name, id)} onOffline={onOffline} />
      {saved && <Saved />}
    </>
  );
}
