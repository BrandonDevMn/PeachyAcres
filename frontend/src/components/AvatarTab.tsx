import { AVATAR_COLORS, type Avatar, type ColorOf, DEFAULT_AVATAR, type Slot, WARDROBE, colorOf, worn } from "@shared/avatar";
import { type InventoryItem, itemName } from "@shared/items";
import { useState } from "react";
import { saveAvatar } from "../api";
import { useWornArmor } from "../avatarArt";
import { wearIcon } from "../icons";
import AvatarPicture from "./AvatarPicture";
import SettingSwitch from "./SettingSwitch";

// Profile's Avatar tab, docs/ux/avatar.md (AVATAR-2 to AVATAR-5, AVATAR-21): the farmer, a wardrobe in sections, and Save.

/** A row of things to wear, or of colors; a color can wait for something to be worn. */
type Row = { slot: Slot; title: string } | { color: ColorOf; title: string; of?: Slot };
const SECTIONS: readonly { name: string; rows: readonly Row[]; armor?: true }[] = [
  { name: "Body", rows: [{ color: "skin", title: "Skin" }, { color: "eyes", title: "Eyes" }] },
  { name: "Hair", rows: [{ slot: "haircut", title: "Haircut" }, { color: "hair", title: "Hair color" }] },
  { name: "Headwear", rows: [{ slot: "headwear", title: "Headwear" }] },
  { name: "Shirts", rows: [{ slot: "top", title: "Shirt" }, { color: "topColor", title: "Shirt color" }], armor: true },
  { name: "Pants", rows: [{ slot: "bottoms", title: "Pants" }, { color: "bottomsColor", title: "Pants color" }] },
  { name: "Shoes", rows: [{ slot: "shoes", title: "Shoes" }, { color: "shoesColor", title: "Shoe color" }] },
  {
    name: "Extras",
    rows: [
      { slot: "beard", title: "Beard" },
      { color: "beardColor", title: "Beard color", of: "beard" },
      { slot: "glasses", title: "Glasses" },
      { slot: "scarf", title: "Scarf" },
      { color: "scarfColor", title: "Scarf color", of: "scarf" },
    ],
  },
];

const Tick = () => (
  <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-card text-xs font-bold text-bark">
    ✓
  </span>
);

/** What the farmer looks like, in words. */
function described(look: Avatar, armor: InventoryItem["itemId"] | null): string {
  const slots: Slot[] = ["haircut", "beard", "headwear", "glasses", "scarf", "top", "bottoms", "shoes"];
  const things = slots.filter((slot) => look[slot] !== "none").map((slot) => worn(slot, look[slot]).name + (slot === "haircut" ? " hair" : slot === "beard" ? " beard" : ""));
  return `Your farmer: ${[...things, ...(look.showArmor && armor ? [itemName(armor)] : [])].join(", ")}`;
}

export default function AvatarTab({ avatar = DEFAULT_AVATAR, items, onSaved, onOffline }: { avatar?: Avatar; items: readonly InventoryItem[] | null; onSaved: (avatar: Avatar) => void; onOffline: () => void }) {
  const [look, setLook] = useState(avatar);
  const [open, setOpen] = useState(SECTIONS[0]!.name);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const armor = useWornArmor(items);
  const changed = (Object.keys(look) as (keyof Avatar)[]).some((key) => look[key] !== avatar[key]);
  const change = (part: Partial<Avatar>) => {
    setLook((now) => ({ ...now, ...part }));
    setSaved(false);
  };
  const section = SECTIONS.find((s) => s.name === open)!;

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
      {/* AVATAR-12: it stays under the small title (SHELL-20) while the wardrobe scrolls. */}
      <div data-testid="avatar-card" className="sticky top-[calc(env(safe-area-inset-top)+3.75rem)] z-[5] flex flex-col gap-2 rounded-2xl bg-card p-2 shadow-sm">
        <div className="flex justify-center rounded-xl bg-peach-100 py-1">
          <AvatarPicture avatar={look} armor={armor} label={described(look, armor)} className="h-[min(14rem,28svh)] w-auto" />
        </div>
        <div role="group" aria-label="Wardrobe" className="-mx-2 flex gap-2 overflow-x-auto overscroll-x-contain px-2 [scrollbar-width:none]">
          {SECTIONS.map(({ name }) => (
            <button key={name} type="button" aria-pressed={open === name} onClick={() => setOpen(name)} className={`min-h-11 min-w-11 shrink-0 rounded-full px-4 font-semibold ${open === name ? "bg-peach-600 text-white" : "bg-peach-100"}`}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <section aria-label={open} className="flex flex-col gap-4 rounded-2xl bg-card p-3 shadow-sm">
        {section.rows.map((row) => {
          if ("color" in row) {
            const { color, title, of } = row;
            if (of && look[of] === "none") return null;
            return (
              <div key={color} role="group" aria-label={title}>
                <p className="pb-1 text-sm">
                  <span className="font-semibold">{title}</span>
                  <span className="text-bark/70"> · {colorOf(color, look[color]).name}</span>
                </p>
                <div className="grid grid-cols-6 justify-items-center gap-y-2">
                  {AVATAR_COLORS[color].map(({ id, name, shades }) => (
                    <button
                      key={id}
                      type="button"
                      aria-label={name}
                      aria-pressed={look[color] === id}
                      disabled={saving}
                      onClick={() => change({ [color]: id })}
                      className={`flex h-11 min-h-11 w-11 min-w-11 items-center justify-center rounded-full border-2 border-bark/30 ${look[color] === id ? "outline-3 outline-offset-2 outline-peach-600" : ""}`}
                      style={{ backgroundColor: shades[1] }}
                    >
                      {look[color] === id && <Tick />}
                    </button>
                  ))}
                </div>
              </div>
            );
          }
          const { slot, title } = row;
          return (
            <div key={slot} role="group" aria-label={title}>
              <p className="pb-2 text-sm">
                <span className="font-semibold">{title}</span>
                <span className="text-bark/70"> · {worn(slot, look[slot]).name}</span>
              </p>
              <div className="grid grid-cols-3 gap-2">
                {WARDROBE[slot].map(({ id, name }) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={name}
                    aria-pressed={look[slot] === id}
                    disabled={saving}
                    onClick={() => change({ [slot]: id })}
                    className={`relative flex min-h-24 min-w-11 flex-col items-center justify-center gap-1 rounded-xl bg-peach-100 p-2 text-sm leading-tight font-semibold ${look[slot] === id ? "outline-3 outline-peach-600" : ""}`}
                  >
                    {id !== "none" && <img src={wearIcon(slot, id)} alt="" width={64} height={52} loading="lazy" className="h-13 w-16 rounded-lg bg-peach-100" />}
                    <span className="text-balance">{name}</span>
                    {look[slot] === id && (
                      <span className="absolute top-1 right-1">
                        <Tick />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {section.armor && (
          <SettingSwitch id="show-armor" name="Show armor" about={armor ? `Wears your ${itemName(armor)} over your shirt. Only for looks: hiding it doesn't take it off.` : "You're not using any armor."} on={look.showArmor} disabled={saving} onChange={(showArmor) => change({ showArmor })} />
        )}
      </section>
      <button type="button" disabled={!changed || saving} onClick={() => void save()} className="min-h-11 min-w-11 rounded-2xl bg-peach-600 px-6 py-3 text-lg font-semibold text-white shadow-sm active:bg-peach-500 disabled:opacity-50">
        {saving ? "Saving…" : "Save"}
      </button>
      {saved && <p role="status" className="text-center text-peach-600">Saved.</p>}
    </div>
  );
}
