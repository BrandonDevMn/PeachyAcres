import { type Avatar, DEFAULT_AVATAR } from "@shared/avatar";
import { useState } from "react";
import { saveCharacter, suggestName } from "../api";
import OutfitEditor, { BODY } from "./OutfitEditor";
import SetupScreen from "./SetupScreen";

// Character creation, docs/design/player.md (PLAYER-2). Shown to a signed-in farm that has no character yet.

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
  const [look, setLook] = useState<Avatar>(DEFAULT_AVATAR);
  return (
    <SetupScreen
      step="Step 1 of 2"
      title="Create your character"
      whose="your"
      suggest={suggestName}
      diceLabel="Suggest a name"
      action="Start farming"
      save={(name) => saveCharacter(name, look)}
      onDone={onDone}
      onOffline={onOffline}
      below={<OutfitEditor label="Avatar" sections={BODY} look={look} onChange={(part) => setLook((now) => ({ ...now, ...part }))} sticky="top-[calc(var(--safe-top,env(safe-area-inset-top))+0.5rem)]" />}
    >
      {onBack && (
        <button type="button" onClick={onBack} className="min-h-11 min-w-11 self-start rounded-xl px-2 font-semibold text-peach-600 active:bg-peach-100">
          <span aria-hidden="true">‹ </span>Back to your farmers
        </button>
      )}
    </SetupScreen>
  );
}
