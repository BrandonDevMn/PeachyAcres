import { aquariumOf } from "./aquarium";
import { medalOf } from "../shared/items";
import { hadStatement } from "./fish";
import { RUNES, runeOf } from "../shared/magic";
import { isFish } from "../shared/fish";
import { peachies } from "../shared/money";
import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { guildCode, readCode, shownCode } from "../game/guilds";
import { LOOKS, type LooksRow, onlyWorn, wearing, withLooks } from "./avatars";
import { inventoryView, isBagItemId } from "../game/inventory";
import { SKILL_IDS, skillView } from "../game/skills";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { NAME_PROBLEM_TEXT, cleanName, nameProblem } from "../shared/names";
import { TOOL_KINDS, type OwnedTool, type WornTool, ownedTools, toolInfo, wearOf } from "../shared/tools";
import { pickIfFirst, toolsAfter, toolsNow } from "./tools";
import { sendGift } from "./gifts";
import type { GiftSendResponse, GuildAndBagResponse, GuildProfile, GuildView, GuildsResponse, Looks } from "../shared/types";
import { skillXps } from "./skills";

// Guilds, docs/design/guilds.md, at /api/v1/me/guilds. The one place players see and touch each
// other's things (BE-24): every call first checks that the session's farm is a member of the guild
// it names, and other members are named by their membership's id, never their farm. Every change is
// one D1 batch.

const { createPrice, maxMembers, maxMove } = balance.guilds;

interface GuildRow {
  id: string;
  name: string;
  code: string;
  master_farm_id: string;
}

async function body(c: Context<AuthEnv>): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await c.req.json();
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The guild, only if this farm is in it: a guild you aren't in looks like one that doesn't exist. */
async function myGuild(c: Context<AuthEnv>, guildId: unknown): Promise<GuildRow | null> {
  if (typeof guildId !== "string") return null;
  return c.env.DB.prepare("select g.* from guilds g join guild_members m on m.guild_id = g.id where g.id = ? and m.farm_id = ?")
    .bind(guildId, c.get("farmId"))
    .first<GuildRow>();
}

const noGuild = (c: Context<AuthEnv>) => apiError(c, 404, "not_found", "No such guild");

async function backpack(c: Context<AuthEnv>, farmId: string) {
  const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?").bind(farmId).all<{ itemId: string; quantity: number }>();
  return inventoryView(results);
}

async function listOf(c: Context<AuthEnv>): Promise<GuildsResponse> {
  const farmId = c.get("farmId");
  const { results } = await c.env.DB.prepare(
    `select g.id, g.name, g.master_farm_id = ?1 as master, (select count(*) from guild_members where guild_id = g.id) as members
       from guild_members m join guilds g on g.id = m.guild_id where m.farm_id = ?1 order by m.joined_at, m.id`,
  )
    .bind(farmId)
    .all<{ id: string; name: string; master: number; members: number }>();
  return { guilds: results.map((g) => ({ ...g, master: g.master === 1 })), createPrice };
}

/** GUILD-9: the tools in a chest, one by one with their uses left; none is in use there. */
async function chestTools(c: Context<AuthEnv>, guildId: string): Promise<OwnedTool[]> {
  const [items, worn] = await c.env.DB.batch([
    c.env.DB.prepare("select item_id as itemId, quantity from guild_chest where guild_id = ?").bind(guildId),
    c.env.DB.prepare("select id, item_id as itemId, uses_left as usesLeft, rune from guild_chest_tools where guild_id = ? order by uses_left, id").bind(guildId),
  ]);
  const none = TOOL_KINDS.map((kind) => ({ kind, itemId: null, toolId: null }));
  return ownedTools(items!.results as { itemId: string; quantity: number }[], worn!.results as WornTool[], none);
}

async function viewOf(c: Context<AuthEnv>, guildId: string): Promise<GuildView> {
  const farmId = c.get("farmId");
  const guild = (await c.env.DB.prepare("select * from guilds where id = ?").bind(guildId).first<GuildRow>())!;
  const [members, chest] = await Promise.all([
    c.env.DB.prepare(
      `select m.id, m.farm_id as farmId, ch.user_name as userName, ch.icon_id as iconId, ch.level, ${LOOKS}
         from guild_members m join characters ch on ch.farm_id = m.farm_id where m.guild_id = ? order by m.joined_at, m.id`,
    )
      .bind(guildId)
      .all<{ id: string; farmId: string; userName: string; iconId: string; level: number } & LooksRow>(),
    c.env.DB.prepare("select item_id as itemId, quantity from guild_chest where guild_id = ?").bind(guildId).all<{ itemId: string; quantity: number }>(),
  ]);
  const master = guild.master_farm_id === farmId;
  return {
    id: guild.id,
    name: guild.name,
    master,
    members: members.results.map(({ farmId: of, ...m }) => ({ ...withLooks(m), master: of === guild.master_farm_id, you: of === farmId })),
    chest: inventoryView(chest.results),
    chestTools: await chestTools(c, guildId),
    ...(master ? { code: shownCode(guild.code) } : {}),
  };
}

/**
 * GUILD-7: a farm leaves one guild, or all of them (account deletion). A leaving master's guild goes
 * to the longest member; a guild nobody is left in closes, chest and all. Run in this order.
 */
export function leaveStatements(DB: D1Database, farmId: string, guildId: string | null = null): D1PreparedStatement[] {
  const nobody = "not exists (select 1 from guild_members where guild_id = guilds.id)";
  return [
    DB.prepare("delete from guild_members where farm_id = ?1 and (?2 is null or guild_id = ?2)").bind(farmId, guildId),
    DB.prepare(
      `update guilds set master_farm_id = (select farm_id from guild_members where guild_id = guilds.id order by joined_at, id limit 1)
        where master_farm_id = ?1 and (?2 is null or id = ?2) and exists (select 1 from guild_members where guild_id = guilds.id)`,
    ).bind(farmId, guildId),
    DB.prepare(`delete from guild_chest_tools where guild_id in (select id from guilds where master_farm_id = ?1 and ${nobody})`).bind(farmId),
    DB.prepare(`delete from guild_chest where guild_id in (select id from guilds where master_farm_id = ?1 and ${nobody})`).bind(farmId),
    DB.prepare(`delete from guilds where master_farm_id = ?1 and ${nobody}`).bind(farmId),
  ];
}

const notEnough = (put: boolean) => (put ? "You don't have that many." : "The chest doesn't have that many.");

/** SKILL-18, in SQL: a stored tool's uses left with its enchantment, before rounding up. */
export const USES = `uses_left / case rune ${RUNES.map((r) => `when '${r}' then ${wearOf(r)}`).join(" ")} else 1.0 end`;

/** Tools on the move: these used ones, by id, and so many new ones, which have no row of their own. */
export interface Which {
  ids: string[];
  fresh: number;
  usesLeft: number;
}

/**
 * GUILD-9: which tools to move: `n` with `usesLeft` left, the one in use last. Null when there aren't that many. Pages from before
 * change 175 name one by its `toolId`, or send neither: then a new one, else the least used. `rune` is the enchantment they have, null
 * for none (MAGIC-7); a page from before change 181 doesn't say, and gets the plain ones first.
 */
export function whichTools(there: readonly OwnedTool[], n: number, input: Record<string, unknown>): Which | null | "bad" {
  if (input.usesLeft === undefined) {
    const { toolId } = input;
    if (n > 1 || (toolId !== undefined && toolId !== null && typeof toolId !== "string")) return "bad";
    const one = toolId === undefined ? there.at(-1) : there.find((t) => t.id === toolId);
    return one ? { ids: one.id ? [one.id] : [], fresh: one.id ? 0 : 1, usesLeft: one.usesLeft } : null;
  }
  const { usesLeft } = input;
  if (typeof usesLeft !== "number" || !Number.isInteger(usesLeft) || usesLeft < 1) return "bad";
  const { rune } = input;
  if (rune !== undefined && rune !== null && !runeOf(rune)) return "bad";
  const which: Which = { ids: [], fresh: 0, usesLeft };
  let left = n;
  for (const t of there.filter((t) => t.usesLeft === usesLeft && (rune === undefined || (t.rune ?? null) === rune)).sort((a, b) => Number(!!a.rune) - Number(!!b.rune) || Number(a.inUse) - Number(b.inUse))) {
    const some = Math.min(left, t.count);
    if (some === 0) break;
    if (t.id) which.ids.push(t.id);
    else which.fresh += some;
    left -= some;
  }
  return left === 0 ? which : null;
}

/**
 * GUILD-9: moves those tools, each used one with its row, so it keeps its uses. The first statement claims it: it leaves this request's
 * mark on the character only if every one of them is still there; the others run only with that mark. False when it didn't.
 */
async function moveTools(c: Context<AuthEnv>, guildId: string, itemId: string, n: number, put: boolean, { ids, fresh, usesLeft }: Which): Promise<boolean> {
  const bag = { stack: "inventory", rows: "tools", owner: "farm_id", id: "?1" };
  const chest = { stack: "guild_chest", rows: "guild_chest_tools", owner: "guild_id", id: "?2" };
  const [from, to] = put ? [bag, chest] : [chest, bag];
  const mark = crypto.randomUUID();
  const step = (sql: string) => c.env.DB.prepare(sql).bind(c.get("farmId"), guildId, itemId, n, JSON.stringify(ids), mark);
  const claimed = "exists (select 1 from characters where farm_id = ?1 and plots_mark = ?6)";
  const listed = "id in (select value from json_each(?5))";
  const theirs = `${from.owner} = ${from.id} and item_id = ?3`;
  const [claim] = await c.env.DB.batch([
    step(
      `update characters set plots_mark = ?6 where farm_id = ?1
          and exists (select 1 from guild_members where guild_id = ?2 and farm_id = ?1)
          and (select count(*) from ${from.rows} where ${theirs} and ${USES} > ${usesLeft - 1} and ${USES} <= ${usesLeft} and ${listed}) = ${ids.length}
          and coalesce((select quantity from ${from.stack} where ${theirs}), 0) - (select count(*) from ${from.rows} where ${theirs}) >= ${fresh}
          and exists (select 1 from ${from.stack} where ${theirs} and quantity >= ?4)`,
    ),
    step(`insert into ${to.stack} (${to.owner}, item_id, quantity) select ${to.id}, ?3, ?4 where ${claimed}
          on conflict (${to.owner}, item_id) do update set quantity = quantity + excluded.quantity`),
    // The emptied stack is deleted before subtracting.
    step(`delete from ${from.stack} where ${theirs} and quantity = ?4 and ${claimed}`),
    step(`update ${from.stack} set quantity = quantity - ?4 where ${theirs} and quantity > ?4 and ${claimed}`),
    step(`insert into ${to.rows} (id, ${to.owner}, item_id, uses_left, rune) select id, ${to.id}, item_id, uses_left, rune from ${from.rows} where ${theirs} and ${listed} and ${claimed}`),
    step(`update tool_picks set item_id = null, tool_id = null where farm_id = ?1 and ${put ? "1" : "0"} and tool_id in (select value from json_each(?5)) and ${claimed}`),
    step(`delete from ${from.rows} where ${theirs} and ${listed} and ${claimed}`),
  ]);
  return claim!.meta.changes > 0;
}

export function guildRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  const hasCharacter = async (c: Context<AuthEnv>) => !!(await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(c.get("farmId")).first());

  routes.get("/", async (c) => c.json(await listOf(c)));

  // GUILD-2: the guild and its first member, only with the Peachies there; then the Peachies.
  routes.post("/", async (c) => {
    const input = await body(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    if (typeof input.name !== "string") return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT.length);
    const name = cleanName(input.name);
    const problem = nameProblem(name);
    if (problem) return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT[problem]);
    if (!(await hasCharacter(c))) return apiError(c, 404, "not_found", "No character yet");
    const farmId = c.get("farmId");
    const id = crypto.randomUUID();
    const at = now();
    const made = "exists (select 1 from guilds where id = ?2)";
    const [added] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into guilds (id, name, code, master_farm_id, created_at)
           select ?2, ?3, ?4, ?1, ?5 where exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?6)`,
      ).bind(farmId, id, name, guildCode(randomInt), at, createPrice),
      c.env.DB.prepare(`insert into guild_members (id, guild_id, farm_id, joined_at) select ?3, ?2, ?1, ?4 where ${made}`).bind(farmId, id, crypto.randomUUID(), at),
      c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = 'gold' and quantity = ?3 and ${made}`).bind(farmId, id, createPrice),
      c.env.DB.prepare(`update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = 'gold' and quantity > ?3 and ${made}`).bind(farmId, id, createPrice),
    ]);
    if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", `A guild costs ${peachies(createPrice)}.`);
    const answer: GuildAndBagResponse = { guild: await viewOf(c, id), items: await backpack(c, farmId) };
    return c.json(answer, 201);
  });

  routes.get("/hall", async (c) => {
    const guild = await myGuild(c, c.req.query("guild"));
    return guild ? c.json(await viewOf(c, guild.id)) : noGuild(c);
  });

  // GUILD-4, GUILD-5: join with a code. One statement, so a full guild never goes over.
  routes.post("/joins", async (c) => {
    const input = await body(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    if (!(await hasCharacter(c))) return apiError(c, 404, "not_found", "No character yet");
    const farmId = c.get("farmId");
    const code = readCode(input.code);
    const guild = code ? await c.env.DB.prepare("select id from guilds where code = ?").bind(code).first<{ id: string }>() : null;
    if (!guild) return apiError(c, 404, "no_guild", "No guild has that code.");
    if (await myGuild(c, guild.id)) return apiError(c, 409, "already_member", "You're already in that guild.");
    const joined = await c.env.DB.prepare(
      `insert into guild_members (id, guild_id, farm_id, joined_at)
         select ?1, id, ?2, ?3 from guilds where id = ?4 and code = ?5 and (select count(*) from guild_members where guild_id = ?4) < ?6
       on conflict (guild_id, farm_id) do nothing`,
    )
      .bind(crypto.randomUUID(), farmId, now(), guild.id, code, maxMembers)
      .run();
    if (!joined.meta.changes && !(await myGuild(c, guild.id))) return apiError(c, 409, "guild_full", "That guild is full.");
    return c.json(await viewOf(c, guild.id), 201);
  });

  routes.post("/leaves", async (c) => {
    const guild = await myGuild(c, (await body(c))?.guildId);
    if (!guild) return noGuild(c);
    await c.env.DB.batch(leaveStatements(c.env.DB, c.get("farmId"), guild.id));
    return c.json(await listOf(c));
  });

  // GUILD-6: the master removes a member, and the code changes in the same write.
  routes.post("/removals", async (c) => {
    const input = await body(c);
    const guild = await myGuild(c, input?.guildId);
    if (!guild) return noGuild(c);
    const farmId = c.get("farmId");
    if (guild.master_farm_id !== farmId) return apiError(c, 403, "not_master", "Only the guild master can do that.");
    const member = await c.env.DB.prepare("select farm_id from guild_members where id = ? and guild_id = ?").bind(String(input?.memberId), guild.id).first<{ farm_id: string }>();
    if (!member) return apiError(c, 404, "not_found", "No such member");
    if (member.farm_id === farmId) return apiError(c, 400, "bad_request", "To go yourself, leave the guild.");
    const mine = "exists (select 1 from guilds where id = ?1 and master_farm_id = ?2)";
    await c.env.DB.batch([
      c.env.DB.prepare(`delete from guild_members where guild_id = ?1 and id = ?3 and ${mine}`).bind(guild.id, farmId, String(input?.memberId)),
      c.env.DB.prepare("update guilds set code = ?3 where id = ?1 and master_farm_id = ?2").bind(guild.id, farmId, guildCode(randomInt)),
    ]);
    return c.json(await viewOf(c, guild.id));
  });

  routes.post("/codes", async (c) => {
    const guild = await myGuild(c, (await body(c))?.guildId);
    if (!guild) return noGuild(c);
    const changed = await c.env.DB.prepare("update guilds set code = ? where id = ? and master_farm_id = ?").bind(guildCode(randomInt), guild.id, c.get("farmId")).run();
    if (!changed.meta.changes) return apiError(c, 403, "not_master", "Only the guild master can do that.");
    return c.json(await viewOf(c, guild.id));
  });

  // GUILD-9: move items between the Bag and the chest. Every statement checks "has at least N" on
  // the side it leaves (unchanged until that side's own statement), so two at once never make items.
  routes.post("/chest", async (c) => {
    const input = await body(c);
    if (!input || (input.move !== "put" && input.move !== "take")) return apiError(c, 400, "bad_request", "Put or take?");
    const { itemId, quantity: n } = input;
    if (!isBagItemId(itemId)) return apiError(c, 400, "bad_request", "No such item");
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > maxMove) return apiError(c, 400, "bad_request", "Bad quantity");
    const guild = await myGuild(c, input.guildId);
    if (!guild) return noGuild(c);
    const farmId = c.get("farmId");
    const DB = c.env.DB;
    const member = "exists (select 1 from guild_members where guild_id = ?2 and farm_id = ?1)";
    // AVATAR-28: not the last one of something worn.
    const isWorn = wearing(itemId);
    const inBag = `exists (select 1 from inventory where farm_id = ?1 and item_id = ?3 and quantity >= ?4 + ${isWorn})`;
    const inChest = "exists (select 1 from guild_chest where guild_id = ?2 and item_id = ?3 and quantity >= ?4)";
    const bind = (sql: string) => DB.prepare(sql).bind(farmId, guild.id, itemId, n);
    const put = input.move === "put";
    if (put && medalOf(itemId)) return apiError(c, 409, "no_medals", "Medals can't be given away."); // GUILD-11
    const tool = toolInfo(itemId);
    if (tool) {
      if (put && tool.tier === "wooden") return apiError(c, 409, "no_wooden_tools", "Trusty tools can't go in the chest.");
      const there = (put ? await toolsNow(c, farmId) : await chestTools(c, guild.id)).filter((t) => t.itemId === itemId);
      const which = whichTools(there, n, input);
      if (which === "bad") return apiError(c, 400, "bad_request", "Which tools?");
      if (!which || !(await moveTools(c, guild.id, itemId, n, put, which))) return apiError(c, 409, "not_enough", notEnough(put));
      if (!put) await pickIfFirst(c, farmId, itemId, n); // SKILL-13
      const answer: GuildAndBagResponse = { guild: await viewOf(c, guild.id), items: await backpack(c, farmId), ...(await toolsAfter(c, farmId)) };
      return c.json(answer);
    }
    // The emptied stack is deleted before subtracting, and each condition is read before its own side changes.
    const fish = !put && isFish(itemId) ? itemId : null;
    const results = await DB.batch(
      put
        ? [
            bind(`insert into guild_chest (guild_id, item_id, quantity) select ?2, ?3, ?4 where ${member} and ${inBag}
                  on conflict (guild_id, item_id) do update set quantity = quantity + excluded.quantity`),
            bind(`delete from inventory where farm_id = ?1 and item_id = ?3 and quantity = ?4 and ${isWorn} = 0 and ${member}`),
            bind(`update inventory set quantity = quantity - ?4 where farm_id = ?1 and item_id = ?3 and quantity > ?4 and ${member}`),
          ]
        : [
            bind(`insert into inventory (farm_id, item_id, quantity) select ?1, ?3, ?4 where ${member} and ${inChest}
                  on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`),
            bind(`delete from guild_chest where guild_id = ?2 and item_id = ?3 and quantity = ?4 and ${member}`),
            bind(`update guild_chest set quantity = quantity - ?4 where guild_id = ?2 and item_id = ?3 and quantity > ?4 and ${member}`),
            ...(fish ? [hadStatement(DB, farmId, fish)] : []), // FISH-10
          ],
    );
    if (!results[0]!.meta.changes) {
      const dressed = put && (await onlyWorn(DB, farmId, itemId, n));
      return dressed ? apiError(c, 409, "being_worn", dressed) : apiError(c, 409, "not_enough", notEnough(put));
    }
    const answer: GuildAndBagResponse = { guild: await viewOf(c, guild.id), items: await backpack(c, farmId), ...(fish && results.at(-1)!.meta.changes ? { newFish: [fish] } : {}) };
    return c.json(answer);
  });

  // GUILD-10: something from the Bag to another member, by mail.
  routes.post("/gifts", async (c) => {
    const input = await body(c);
    const { itemId, quantity: n } = input ?? {};
    if (!isBagItemId(itemId)) return apiError(c, 400, "bad_request", "No such item");
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > maxMove) return apiError(c, 400, "bad_request", "Bad quantity");
    const guild = await myGuild(c, input!.guildId);
    if (!guild) return noGuild(c);
    const farmId = c.get("farmId");
    const to = await c.env.DB.prepare("select farm_id from guild_members where id = ? and guild_id = ?").bind(String(input!.memberId), guild.id).first<{ farm_id: string }>();
    if (!to) return apiError(c, 404, "not_found", "No such member");
    if (to.farm_id === farmId) return apiError(c, 400, "bad_request", "That's you.");
    if (medalOf(itemId)) return apiError(c, 409, "no_medals", "Medals can't be given away."); // GUILD-11
    const tool = toolInfo(itemId);
    if (tool?.tier === "wooden") return apiError(c, 409, "no_wooden_tools", "Trusty tools can't be sent.");
    const which = tool ? whichTools((await toolsNow(c, farmId)).filter((t) => t.itemId === itemId), n, input!) : { ids: [], fresh: n, usesLeft: 1 };
    if (which === "bad") return apiError(c, 400, "bad_request", "Which tools?");
    if (!which || !(await sendGift(c, { guildId: guild.id, to: to.farm_id, itemId, n, now: now(), which }))) {
      const dressed = await onlyWorn(c.env.DB, farmId, itemId, n);
      return dressed ? apiError(c, 409, "being_worn", dressed) : apiError(c, 409, "not_enough", notEnough(true));
    }
    const answer: GiftSendResponse = { items: await backpack(c, farmId), ...(await toolsAfter(c, farmId)) };
    return c.json(answer, 201);
  });

  // GUILD-8: another member's profile, farm and Bag (the user's choice), read-only.
  routes.get("/profile", async (c) => {
    const guild = await myGuild(c, c.req.query("guild"));
    if (!guild) return noGuild(c);
    const row = await c.env.DB.prepare(
      `select ch.farm_id as farmId, ch.user_name as userName, ch.icon_id as iconId, ch.level, ${LOOKS}, ch.day_count as dayCount, ch.plots, ch.barns, ch.coops,
              fp.name as farmName, fp.icon_id as farmIconId,
              (select count(*) from cows where farm_id = ch.farm_id) as cows,
              (select count(*) from chickens where farm_id = ch.farm_id) as chickens,
              (select count(*) from dogs where farm_id = ch.farm_id) as dogs
         from guild_members m join characters ch on ch.farm_id = m.farm_id left join farm_profiles fp on fp.farm_id = m.farm_id
        where m.guild_id = ? and m.id = ?`,
    )
      .bind(guild.id, c.req.query("member") ?? "")
      .first<Omit<GuildProfile, "you" | "skills" | "farm" | "items" | keyof Looks> & LooksRow & { farmId: string; farmName: string | null; farmIconId: string | null }>();
    if (!row) return apiError(c, 404, "not_found", "No such member");
    const { farmId, farmName, farmIconId, ...rest } = row;
    const xp = await skillXps(c, farmId);
    const { built, fish, capacity } = await aquariumOf(c, farmId);
    const answer: GuildProfile = {
      you: farmId === c.get("farmId"),
      ...withLooks(rest),
      farm: farmName === null ? null : { name: farmName, iconId: farmIconId! },
      skills: SKILL_IDS.map((s) => skillView(s, xp[s] ?? 0)),
      items: await backpack(c, farmId),
      aquarium: built ? { fish, capacity } : null,
    };
    return c.json(answer);
  });

  return routes;
}
