import { AVATAR_COLORS, type Avatar, type ClothesId, type ColorOf, type Slot, WARDROBE, type Wearable, clothesOf, colorOf, worn } from "@shared/avatar";
import { type InventoryItem, itemName } from "@shared/items";
import { useState } from "react";
import { wearIcon } from "../icons";
import AvatarPicture from "./AvatarPicture";
import SettingSwitch from "./SettingSwitch";

// The farmer with everything about them in sections, docs/ux/avatar.md (AVATAR-2 to AVATAR-5, AVATAR-12, AVATAR-21, AVATAR-30): their body, on the Avatar
// tab and in setup, and their clothes, on the Wardrobe tab. Whoever shows it keeps the look and saves it.

/** A row of things to wear, or of colors; a color can wait for something to be worn. */
type Row = { slot: Slot; title: string } | { color: ColorOf; title: string; of?: Slot };
export interface Section {
  name: string;
  rows: readonly Row[];
  /** With Show armor under it (AVATAR-20). */
  armor?: true;
}
export const BODY: readonly Section[] = [
  { name: "Body", rows: [{ color: "skin", title: "Skin" }, { color: "eyes", title: "Eyes" }] },
  { name: "Hair", rows: [{ slot: "haircut", title: "Haircut" }, { color: "hair", title: "Hair color" }] },
  { name: "Beard", rows: [{ slot: "beard", title: "Beard" }, { color: "beardColor", title: "Beard color", of: "beard" }] },
];
export const CLOTHING: readonly Section[] = [
  { name: "Headwear", rows: [{ slot: "headwear", title: "Headwear" }, { color: "headwearColor", title: "Headwear color", of: "headwear" }] },
  { name: "Shirts", rows: [{ slot: "top", title: "Shirt" }, { color: "topColor", title: "Shirt color", of: "top" }], armor: true },
  { name: "Pants", rows: [{ slot: "bottoms", title: "Pants" }, { color: "bottomsColor", title: "Pants color", of: "bottoms" }] },
  { name: "Shoes", rows: [{ slot: "shoes", title: "Shoes" }, { color: "shoesColor", title: "Shoes color", of: "shoes" }] },
  { name: "Extras", rows: [{ slot: "glasses", title: "Glasses" }, { color: "glassesColor", title: "Glasses color", of: "glasses" }, { slot: "scarf", title: "Scarf" }, { color: "scarfColor", title: "Scarf color", of: "scarf" }] },
];

const Tick = () => (
  <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-card text-xs font-bold text-bark">
    ✓
  </span>
);

/** What the farmer looks like, in words. */
function described(look: Avatar, armor: InventoryItem["itemId"] | null): string {
  const slots: Slot[] = ["haircut", "beard", "headwear", "glasses", "scarf", "top", "bottoms", "shoes"];
  const things = slots.filter((slot) => look[slot] !== "none").map((slot) => worn(slot, look[slot]).name + (look.dyes[look[slot] as ClothesId] ? ` in ${colorOf("topColor", look.dyes[look[slot] as ClothesId]!).name}` : "") + (slot === "haircut" ? " hair" : slot === "beard" ? " beard" : ""));
  return `Your farmer: ${[...things, ...(look.showArmor && armor ? [itemName(armor)] : [])].join(", ")}`;
}

export default function OutfitEditor({
  label,
  sections,
  look,
  onChange,
  owned = [],
  armor = null,
  disabled = false,
  sticky = "top-[calc(var(--safe-top,env(safe-area-inset-top))+3.75rem)]",
}: {
  /** What the row of sections is called. */
  label: string;
  sections: readonly Section[];
  look: Avatar;
  onChange: (part: Partial<Avatar>) => void;
  /** AVATAR-21: the clothes they own; what isn't an item is everyone's. */
  owned?: readonly string[];
  armor?: InventoryItem["itemId"] | null;
  disabled?: boolean;
  /** Where the farmer stops as the page scrolls: under the small title (SHELL-20). */
  sticky?: string;
}) {
  const [open, setOpen] = useState(sections[0]!.name);
  const section = sections.find((s) => s.name === open)!;
  return (
    <>
      {/* AVATAR-12: it stays while the rest scrolls. */}
      <div data-testid="avatar-card" className={`sticky ${sticky} z-[5] flex w-full flex-col gap-2 rounded-2xl bg-card p-2 shadow-sm`}>
        <div className="flex justify-center rounded-xl bg-peach-100 py-1">
          <AvatarPicture avatar={look} armor={armor} label={described(look, armor)} className="h-[min(14rem,28*var(--vh,1svh))] w-auto" />
        </div>
        <div role="group" aria-label={label} className="-mx-2 flex gap-2 overflow-x-auto overscroll-x-contain px-2 [scrollbar-width:none]">
          {sections.map(({ name }) => (
            <button key={name} type="button" aria-pressed={open === name} onClick={() => setOpen(name)} className={`min-h-11 min-w-11 shrink-0 rounded-full px-4 font-semibold ${open === name ? "bg-peach-600 text-white" : "bg-peach-100"}`}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <section aria-label={open} className="flex w-full flex-col gap-4 rounded-2xl bg-card p-3 text-left shadow-sm">
        {section.rows.map((row) => {
          if ("color" in row) {
            const { color, title, of } = row;
            if (of && look[of] === "none") return null;
            const piece = of && clothesOf(look[of]);
            /** AVATAR-30: a piece keeps the color picked for it; its own needs no keeping. */
            const pick = (id: string) => {
              if (!piece) return onChange({ [color]: id });
              const { [piece.id as ClothesId]: _, ...others } = look.dyes;
              onChange({ dyes: id === piece.color ? others : { ...others, [piece.id]: id } });
            };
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
                      disabled={disabled}
                      onClick={() => pick(id)}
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
          const things = (WARDROBE[slot] as readonly Wearable[]).filter(({ id }) => !clothesOf(id) || owned.includes(id) || look[slot] === id);
          return (
            <div key={slot} role="group" aria-label={title}>
              <p className="pb-2 text-sm">
                <span className="font-semibold">{title}</span>
                <span className="text-bark/70"> · {things.every(({ id }) => id === "none") ? "You don't have any yet" : worn(slot, look[slot]).name}</span>
              </p>
              <div className="grid grid-cols-3 gap-2">
                {things.map(({ id, name }) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={name}
                    aria-pressed={look[slot] === id}
                    disabled={disabled}
                    onClick={() => onChange({ [slot]: id })}
                    className={`relative flex min-h-24 min-w-11 flex-col items-center justify-center gap-1 rounded-xl bg-peach-100 p-2 text-sm leading-tight font-semibold ${look[slot] === id ? "outline-3 outline-peach-600" : ""}`}
                  >
                    {id !== "none" && <img src={wearIcon(slot, id)} alt="" width={64} height={64} loading="lazy" className="h-16 w-16 rounded-lg bg-peach-100" />}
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
          <SettingSwitch id="show-armor" name="Show armor" about={armor ? `Wears your ${itemName(armor)} over your shirt. Only for looks: hiding it doesn't take it off.` : "You're not using any armor."} on={look.showArmor} disabled={disabled} onChange={(showArmor) => onChange({ showArmor })} />
        )}
      </section>
    </>
  );
}
