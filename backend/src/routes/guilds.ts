import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { guildCode, readCode, shownCode } from "../game/guilds";
import { inventoryView, isBagItemId } from "../game/inventory";
import { SKILL_IDS, skillView } from "../game/skills";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { NAME_PROBLEM_TEXT, cleanName, nameProblem } from "../shared/names";
import { toolInfo } from "../shared/tools";
import type { GuildAndBagResponse, GuildProfile, GuildView, GuildsResponse } from "../shared/types";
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

async function viewOf(c: Context<AuthEnv>, guildId: string): Promise<GuildView> {
  const farmId = c.get("farmId");
  const guild = (await c.env.DB.prepare("select * from guilds where id = ?").bind(guildId).first<GuildRow>())!;
  const [members, chest] = await Promise.all([
    c.env.DB.prepare(
      `select m.id, m.farm_id as farmId, ch.user_name as userName, ch.icon_id as iconId, ch.level
         from guild_members m join characters ch on ch.farm_id = m.farm_id where m.guild_id = ? order by m.joined_at, m.id`,
    )
      .bind(guildId)
      .all<{ id: string; farmId: string; userName: string; iconId: string; level: number }>(),
    c.env.DB.prepare("select item_id as itemId, quantity from guild_chest where guild_id = ?").bind(guildId).all<{ itemId: string; quantity: number }>(),
  ]);
  const master = guild.master_farm_id === farmId;
  return {
    id: guild.id,
    name: guild.name,
    master,
    members: members.results.map(({ farmId: of, ...m }) => ({ ...m, master: of === guild.master_farm_id, you: of === farmId })),
    chest: inventoryView(chest.results),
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
    DB.prepare(`delete from guild_chest where guild_id in (select id from guilds where master_farm_id = ?1 and ${nobody})`).bind(farmId),
    DB.prepare(`delete from guilds where master_farm_id = ?1 and ${nobody}`).bind(farmId),
  ];
}

export function guildRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  const hasCharacter = async (c: Context<AuthEnv>) => !!(await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(c.get("farmId")).first());

  routes.get("/", async (c) => c.json(await listOf(c)));

  // GUILD-2: the guild and its first member, only with the Gold there; then the Gold.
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
    if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", `A guild costs ${createPrice.toLocaleString("en-US")} Gold.`);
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
    const inBag = "exists (select 1 from inventory where farm_id = ?1 and item_id = ?3 and quantity >= ?4)";
    const inChest = "exists (select 1 from guild_chest where guild_id = ?2 and item_id = ?3 and quantity >= ?4)";
    const bind = (sql: string) => DB.prepare(sql).bind(farmId, guild.id, itemId, n);
    let changes: number;
    if (input.move === "put") {
      const [moved] = await DB.batch([
        bind(`insert into guild_chest (guild_id, item_id, quantity) select ?2, ?3, ?4 where ${member} and ${inBag}
              on conflict (guild_id, item_id) do update set quantity = quantity + excluded.quantity`),
        bind(`delete from inventory where farm_id = ?1 and item_id = ?3 and quantity = ?4 and ${member}`),
        bind(`update inventory set quantity = quantity - ?4 where farm_id = ?1 and item_id = ?3 and quantity > ?4 and ${member}`),
      ]);
      changes = moved!.meta.changes;
    } else {
      // TOWN-7: one of each tool. The plain insert fails if they have it, which undoes the batch.
      const tool = toolInfo(itemId) !== null;
      if (tool && n > 1) return apiError(c, 409, "already_have", "You can only carry one of those.");
      const has = () => DB.prepare("select 1 from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first();
      if (tool && (await has())) return apiError(c, 409, "already_have", "You already have one.");
      try {
        const [moved] = await DB.batch([
          bind(`insert into inventory (farm_id, item_id, quantity) select ?1, ?3, ?4 where ${member} and ${inChest}
                ${tool ? "" : "on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity"}`),
          bind(`delete from guild_chest where guild_id = ?2 and item_id = ?3 and quantity = ?4 and ${member}`),
          bind(`update guild_chest set quantity = quantity - ?4 where guild_id = ?2 and item_id = ?3 and quantity > ?4 and ${member}`),
        ]);
        changes = moved!.meta.changes;
      } catch (error) {
        if (tool && (await has())) return apiError(c, 409, "already_have", "You already have one.");
        throw error;
      }
    }
    if (!changes) return apiError(c, 409, "not_enough", input.move === "put" ? "You don't have that many." : "The chest doesn't have that many.");
    const answer: GuildAndBagResponse = { guild: await viewOf(c, guild.id), items: await backpack(c, farmId) };
    return c.json(answer);
  });

  // GUILD-8: another member's profile, farm and Bag (the user's choice), read-only.
  routes.get("/profile", async (c) => {
    const guild = await myGuild(c, c.req.query("guild"));
    if (!guild) return noGuild(c);
    const row = await c.env.DB.prepare(
      `select ch.farm_id as farmId, ch.user_name as userName, ch.icon_id as iconId, ch.level, ch.day_count as dayCount, ch.plots, ch.barns, ch.coops,
              fp.name as farmName, fp.icon_id as farmIconId,
              (select count(*) from cows where farm_id = ch.farm_id) as cows,
              (select count(*) from chickens where farm_id = ch.farm_id) as chickens,
              (select count(*) from dogs where farm_id = ch.farm_id) as dogs
         from guild_members m join characters ch on ch.farm_id = m.farm_id left join farm_profiles fp on fp.farm_id = m.farm_id
        where m.guild_id = ? and m.id = ?`,
    )
      .bind(guild.id, c.req.query("member") ?? "")
      .first<Omit<GuildProfile, "skills" | "farm" | "items"> & { farmId: string; farmName: string | null; farmIconId: string | null }>();
    if (!row) return apiError(c, 404, "not_found", "No such member");
    const { farmId, farmName, farmIconId, ...rest } = row;
    const xp = await skillXps(c, farmId);
    const answer: GuildProfile = {
      ...rest,
      farm: farmName === null ? null : { name: farmName, iconId: farmIconId! },
      skills: SKILL_IDS.map((s) => skillView(s, xp[s] ?? 0)),
      items: await backpack(c, farmId),
    };
    return c.json(answer);
  });

  return routes;
}
