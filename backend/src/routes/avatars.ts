import { type Avatar, CLOTHES, DEFAULT_AVATAR, clothesOf, shownOnly, wholeAvatar } from "../shared/avatar";
import { itemName, type BagItemId } from "../shared/items";
import { toolsOf } from "../shared/tools";
import type { Looks } from "../shared/types";

// What farmers look like, docs/ux/avatar.md: read with whoever is listed (AVATAR-8), and what can't leave the Bag while it's worn (AVATAR-28).

export interface SavedLook {
  avatarLook: string | null;
  avatarSkin: string | null;
  avatarHair: string | null;
  avatarEyes: string | null;
}

/** AVATAR-6: null until the player has saved one; the page then shows the default. */
export function savedAvatar(row: SavedLook): Avatar | null {
  if (row.avatarLook) return wholeAvatar(JSON.parse(row.avatarLook) as Partial<Avatar>);
  return row.avatarSkin ? wholeAvatar({ skin: row.avatarSkin, hair: row.avatarHair, eyes: row.avatarEyes }) : null;
}

/** The columns `looksOf` reads, from characters as `ch`: the outfit, and the armor in use as SKILL-13 picks it. */
export const LOOKS = `ch.avatar_look as avatarLook, ch.avatar_skin as avatarSkin, ch.avatar_hair as avatarHair, ch.avatar_eyes as avatarEyes,
  case when exists (select 1 from tool_picks where farm_id = ch.farm_id and kind = 'armor') then (select item_id from tool_picks where farm_id = ch.farm_id and kind = 'armor')
       else (select i.item_id from inventory i join json_each('${JSON.stringify(toolsOf("armor").map((t) => t.itemId))}') j on j.value = i.item_id where i.farm_id = ch.farm_id order by j.key desc limit 1)
  end as armorInUse`;
export type LooksRow = SavedLook & { armorInUse: string | null };

export function looksOf({ armorInUse, ...row }: LooksRow): Looks {
  const avatar = shownOnly(savedAvatar(row) ?? DEFAULT_AVATAR);
  return { avatar, armor: avatar.showArmor ? (armorInUse as BagItemId | null) : null };
}

/** A row with its looks read, and the columns they came from gone. */
export function withLooks<R extends LooksRow>({ avatarLook, avatarSkin, avatarHair, avatarEyes, armorInUse, ...rest }: R) {
  return { ...rest, ...looksOf({ avatarLook, avatarSkin, avatarHair, avatarEyes, armorInUse }) };
}

const LOOK_IDS = new Set<string>(CLOTHES.map((w) => w.id));
/** SQL: 1 when farm ?1 is wearing this item, else 0. Only a known piece of clothing goes into the text. */
export const wearing = (itemId: string): string =>
  LOOK_IDS.has(itemId) ? `(select count(*) from characters where farm_id = ?1 and exists (select 1 from json_each(coalesce(avatar_look, '${JSON.stringify(DEFAULT_AVATAR)}')) where value = '${itemId}'))` : "0";

/** AVATAR-28: is it only what they're wearing that's left? For saying why it can't go. */
export async function onlyWorn(DB: D1Database, farmId: string, itemId: string, n: number): Promise<string | null> {
  if (!clothesOf(itemId)) return null;
  const row = await DB.prepare(`select quantity from inventory where farm_id = ?1 and item_id = ?2 and quantity >= ?3 and ${wearing(itemId)} = 1`).bind(farmId, itemId, n).first();
  return row ? `You're wearing your ${itemName(itemId as BagItemId)}. Change first.` : null;
}
