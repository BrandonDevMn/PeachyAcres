import { type Avatar, wholeAvatar } from "@shared/avatar";
import type { InventoryItem } from "@shared/items";
import { useState } from "react";
import { saveAvatar } from "../api";
import { useWornArmor } from "../avatarArt";
import OutfitEditor, { BODY, CLOTHING } from "./OutfitEditor";

// Profile's Avatar and Wardrobe tabs, docs/ux/avatar.md (AVATAR-1, AVATAR-2, AVATAR-5, AVATAR-21): the body, or the clothes they own, and Save.

export default function AvatarTab({ clothes = false, avatar, items, onSaved, onOffline }: { /** The Wardrobe tab. */ clothes?: boolean; avatar: Avatar; items: readonly InventoryItem[] | null; onSaved: (avatar: Avatar) => void; onOffline: () => void }) {
  /** Only what's been changed here, so saving one tab doesn't undo the other. */
  const [changes, setChanges] = useState<Partial<Avatar>>({});
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ text: string; refused?: true } | null>(null);
  const armor = useWornArmor(items);
  const look = wholeAvatar({ ...avatar, ...changes });
  const changed = (Object.keys(look) as (keyof Avatar)[]).some((key) => JSON.stringify(look[key]) !== JSON.stringify(avatar[key]));

  async function save() {
    setSaving(true);
    try {
      const answer = await saveAvatar(look);
      if ("refused" in answer) setSaid({ text: answer.refused, refused: true });
      else {
        onSaved(answer.saved);
        setSaid({ text: "Saved." });
      }
      setChanges({});
    } catch {
      onOffline();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <OutfitEditor
        label={clothes ? "Wardrobe" : "Avatar"}
        sections={clothes ? CLOTHING : BODY}
        look={look}
        owned={(items ?? []).map((i) => i.itemId)}
        armor={armor}
        disabled={saving}
        onChange={(part) => {
          setChanges((now) => ({ ...now, ...part }));
          setSaid(null);
        }}
      />
      <button type="button" disabled={!changed || saving} onClick={() => void save()} className="min-h-11 min-w-11 rounded-2xl bg-peach-600 px-6 py-3 text-lg font-semibold text-white shadow-sm active:bg-peach-500 disabled:opacity-50">
        {saving ? "Saving…" : "Save"}
      </button>
      {said && <p role={said.refused ? "alert" : "status"} className="text-center text-peach-600">{said.text}</p>}
    </div>
  );
}
