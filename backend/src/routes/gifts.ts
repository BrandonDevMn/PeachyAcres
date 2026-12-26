import type { Context } from "hono";
import type { AuthEnv } from "../auth/session";
import { apiError } from "../http/errors";
import { isFish } from "../shared/fish";
import type { BagItemId } from "../shared/items";
import type { RuneId } from "../shared/magic";
import { toolInfo, wearOf } from "../shared/tools";
import type { Gift } from "../shared/types";
import { wearing } from "./avatars";
import { hadStatement } from "./fish";
import { USES } from "./guilds";
import type { Which } from "./guilds";
import { pickIfFirst } from "./tools";

// Gifts between guildmates, docs/design/guilds.md (GUILD-10): sent from a member's profile (routes/guilds.ts), taken from the Mailbox
// (routes/community.ts). Each is one D1 batch, so an item is always in exactly one place.

/** Every gift waiting in this farm's Mailbox, newest first. Those of one gift are all alike, so its first tool speaks for them. */
export async function giftsOf(c: Context<AuthEnv>, farmId: string): Promise<Gift[]> {
  const { results } = await c.env.DB.prepare(
    `select g.id, g.from_name as sender, g.item_id as itemId, g.quantity, t.uses_left as uses, t.rune
       from gifts g left join gift_tools t on t.id = (select id from gift_tools where gift_id = g.id order by id limit 1)
      where g.farm_id = ? order by g.created_at desc, g.id`,
  )
    .bind(farmId)
    .all<{ id: string; sender: string; itemId: BagItemId; quantity: number; uses: number | null; rune: RuneId | null }>();
  return results.map(({ id, sender, itemId, quantity, uses, rune }) => {
    const tool = toolInfo(itemId);
    return { id, from: sender, itemId, quantity, ...(tool ? { usesLeft: uses === null ? tool.durability : Math.ceil(uses / wearOf(rune)) } : {}), ...(rune ? { rune } : {}) };
  });
}

/**
 * GUILD-10: out of the sender's Bag and into the other's Mailbox. The first statement claims it: it leaves this request's mark on the
 * sender only if both are in the guild and everything is still there; the others run only with that mark. False when it didn't.
 */
export async function sendGift(c: Context<AuthEnv>, { guildId, to, itemId, n, now, which }: { guildId: string; to: string; itemId: string; n: number; now: number; which: Which }): Promise<boolean> {
  const mark = crypto.randomUUID();
  const step = (sql: string) => c.env.DB.prepare(sql).bind(c.get("farmId"), itemId, n, JSON.stringify(which.ids), to, guildId, now, mark);
  // The mark is the gift's id too, so the tools' statement can name it.
  const claimed = "exists (select 1 from characters where farm_id = ?1 and plots_mark = ?8)";
  const listed = "farm_id = ?1 and item_id = ?2 and id in (select value from json_each(?4))";
  const [claim] = await c.env.DB.batch([
    step(
      `update characters set plots_mark = ?8 where farm_id = ?1
          and (select count(*) from guild_members where guild_id = ?6 and farm_id in (?1, ?5)) = 2
          and (select count(*) from tools where ${listed} and ${USES} > ${which.usesLeft - 1} and ${USES} <= ${which.usesLeft}) = ${which.ids.length}
          and coalesce((select quantity from inventory where farm_id = ?1 and item_id = ?2), 0) - (select count(*) from tools where farm_id = ?1 and item_id = ?2) >= ${which.fresh} + ${wearing(itemId)}`,
    ),
    step(`insert into gifts (id, farm_id, from_name, item_id, quantity, created_at) select ?8, ?5, user_name, ?2, ?3, ?7 from characters where farm_id = ?1 and plots_mark = ?8`),
    step(`insert into gift_tools (id, gift_id, item_id, uses_left, rune) select id, ?8, item_id, uses_left, rune from tools where ${listed} and ${claimed}`),
    step(`update tool_picks set item_id = null, tool_id = null where farm_id = ?1 and tool_id in (select value from json_each(?4)) and ${claimed}`),
    step(`delete from tools where ${listed} and ${claimed}`),
    // The emptied stack is deleted before subtracting.
    step(`delete from inventory where farm_id = ?1 and item_id = ?2 and quantity = ?3 and ${claimed}`),
    step(`update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = ?2 and quantity > ?3 and ${claimed}`),
  ]);
  return claim!.meta.changes > 0;
}

/** GUILD-10: what's in a gift goes to the Bag and the gift goes, together: a second take finds nothing. A Response is the refusal. */
export async function takeGift(c: Context<AuthEnv>, giftId: unknown) {
  if (typeof giftId !== "string" || giftId.length > 64) return apiError(c, 400, "bad_request", "Bad gift");
  const farmId = c.get("farmId");
  const DB = c.env.DB;
  const gift = await DB.prepare("select item_id as itemId, quantity from gifts where id = ? and farm_id = ?").bind(giftId, farmId).first<{ itemId: string; quantity: number }>();
  const gone = () => apiError(c, 404, "not_found", "No such gift");
  if (!gift) return gone();
  const fish = isFish(gift.itemId) ? gift.itemId : null;
  const mine = "gift_id in (select id from gifts where id = ?1 and farm_id = ?2)";
  const results = await DB.batch([
    DB.prepare(
      `insert into inventory (farm_id, item_id, quantity) select farm_id, item_id, quantity from gifts where id = ?1 and farm_id = ?2
       on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
    ).bind(giftId, farmId),
    DB.prepare(`insert into tools (id, farm_id, item_id, uses_left, rune) select id, ?2, item_id, uses_left, rune from gift_tools where ${mine}`).bind(giftId, farmId),
    DB.prepare(`delete from gift_tools where ${mine}`).bind(giftId, farmId),
    DB.prepare("delete from gifts where id = ?1 and farm_id = ?2").bind(giftId, farmId),
    ...(fish ? [hadStatement(DB, farmId, fish)] : []), // FISH-10
  ]);
  if (!results[0]!.meta.changes) return gone();
  await pickIfFirst(c, farmId, gift.itemId, gift.quantity); // SKILL-13
  return fish && results.at(-1)!.meta.changes ? { newFish: [fish] } : {};
}

/** ACCOUNT-13: what's still in a farm's Mailbox goes with it. What it sent stays with who it went to. */
export const forgetGifts = (DB: D1Database, farmId: string): D1PreparedStatement[] => [
  DB.prepare("delete from gift_tools where gift_id in (select id from gifts where farm_id = ?)").bind(farmId),
  DB.prepare("delete from gifts where farm_id = ?").bind(farmId),
];
