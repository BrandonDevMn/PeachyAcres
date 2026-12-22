import { FARM_ICONS } from "@shared/farm-icons";
import { saveFarm, suggestFarmName } from "../api";
import { farmIcon } from "../icons";
import type { Picture } from "./EditCard";
import SetupScreen from "./SetupScreen";

// Farm setup, docs/design/player.md (PLAYER-2). Shown after character creation to a farm that is not set up.

export const FARM_PICTURES: readonly Picture[] = FARM_ICONS.map(({ id, label }) => ({ id, label, src: farmIcon(id) }));

export default function FarmScreen({ onDone, onOffline }: { onDone: () => void; onOffline: () => void }) {
  return (
    <SetupScreen step="Step 2 of 2" title="Choose your farm" whose="your farm's" pictures={FARM_PICTURES} captions suggest={suggestFarmName} diceLabel="Suggest a farm name" action="Move in" save={saveFarm} onDone={onDone} onOffline={onOffline} />
  );
}
