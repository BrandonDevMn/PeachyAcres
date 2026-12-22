import { ICON_IDS } from "@shared/icons";
import { saveCharacter, suggestName } from "../api";
import { characterIcon } from "../icons";
import type { Picture } from "./EditCard";
import SetupScreen from "./SetupScreen";

// Character creation, docs/design/player.md (PLAYER-2). Shown to a signed-in farm that has no character yet.

/** "plague-doctor" -> "Plague doctor", for the icon's accessible name. */
export function iconLabel(id: string): string {
  const words = id.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
export const CHARACTER_PICTURES: readonly Picture[] = ICON_IDS.map((id) => ({ id, label: iconLabel(id), src: characterIcon(id) }));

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
  return (
    <SetupScreen step="Step 1 of 2" title="Create your character" whose="your" pictures={CHARACTER_PICTURES} suggest={suggestName} diceLabel="Suggest a name" action="Start farming" save={saveCharacter} onDone={onDone} onOffline={onOffline}>
      {onBack && (
        <button type="button" onClick={onBack} className="min-h-11 min-w-11 self-start rounded-xl px-2 font-semibold text-peach-600 active:bg-peach-100">
          <span aria-hidden="true">‹ </span>Back to your farmers
        </button>
      )}
    </SetupScreen>
  );
}
