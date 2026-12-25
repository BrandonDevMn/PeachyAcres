import { AVATAR_COLORS, AVATAR_PARTS, type Avatar, type AvatarPart, DEFAULT_AVATAR } from "@shared/avatar";
import { useState } from "react";
import { saveAvatar } from "../api";
import AvatarPicture from "./AvatarPicture";

// Profile's Avatar tab, docs/ux/avatar.md: the farmer, its swatches and Save.

const TITLE: Record<AvatarPart, string> = { skin: "Skin", hair: "Hair", eyes: "Eyes" };
const nameOf = (part: AvatarPart, avatar: Avatar) => AVATAR_COLORS[part].find((c) => c.id === avatar[part])!.name;

export default function AvatarTab({ avatar = DEFAULT_AVATAR, onSaved, onOffline }: { avatar?: Avatar; onSaved: (avatar: Avatar) => void; onOffline: () => void }) {
  const [look, setLook] = useState(avatar);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const changed = AVATAR_PARTS.some((part) => look[part] !== avatar[part]);

  async function save() {
    setSaving(true);
    try {
      onSaved(await saveAvatar(look));
      setSaved(true);
    } catch {
      onOffline();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* AVATAR-12: it stays under the small title (SHELL-20) while the swatches scroll. */}
      <div data-testid="avatar-card" className="sticky top-[calc(env(safe-area-inset-top)+3.75rem)] z-[5] flex justify-center rounded-2xl bg-peach-100 p-3 shadow-sm">
        <AvatarPicture avatar={look} label={`Your farmer: ${nameOf("skin", look)} skin, ${nameOf("hair", look)} hair, ${nameOf("eyes", look)} eyes`} className="h-56 w-auto" />
      </div>
      <section aria-label="Colors" className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-sm">
        {AVATAR_PARTS.map((part) => (
          <div key={part} role="group" aria-label={TITLE[part]}>
            <p className="pb-1 text-sm">
              <span className="font-semibold">{TITLE[part]}</span>
              <span className="text-bark/70"> · {nameOf(part, look)}</span>
            </p>
            <div className="grid grid-cols-6 justify-items-center gap-y-2">
              {AVATAR_COLORS[part].map(({ id, name, shades }) => {
                const chosen = look[part] === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={name}
                    aria-pressed={chosen}
                    disabled={saving}
                    onClick={() => {
                      setLook((now) => ({ ...now, [part]: id }));
                      setSaved(false);
                    }}
                    className={`flex h-11 min-h-11 w-11 min-w-11 items-center justify-center rounded-full border-2 border-bark/30 ${chosen ? "outline-3 outline-offset-2 outline-peach-600" : ""}`}
                    style={{ backgroundColor: shades[1] }}
                  >
                    {chosen && (
                      <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-card text-xs font-bold text-bark">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>
      <button type="button" disabled={!changed || saving} onClick={() => void save()} className="min-h-11 min-w-11 rounded-2xl bg-peach-600 px-6 py-3 text-lg font-semibold text-white shadow-sm active:bg-peach-500 disabled:opacity-50">
        {saving ? "Saving…" : "Save"}
      </button>
      {saved && <p role="status" className="text-center text-peach-600">Saved.</p>}
    </div>
  );
}
