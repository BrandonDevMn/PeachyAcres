import { hadStatement } from "./fish";
import { isFish } from "../shared/fish";
import type { Context, MiddlewareHandler } from "hono";
import { Hono } from "hono";
import { type AuthEnv } from "../auth/session";
import { SESSION_TTL_MS } from "../auth/rules";
import { pickIfFirst } from "./tools";
import { inventoryView, isBagItemId } from "../game/inventory";
import { apiError } from "../http/errors";
import type { AdminLogResponse, AdminPlayer, AdminPlayerDetails, AdminPlayerResponse, AdminPlayersResponse, BarnView, CoopView } from "../shared/types";
import { dateOf } from "../game/calendar";
import { fieldView, type SlotRow } from "../game/farming";
import { SKILL_IDS, levelProgress, levelSum, skillView } from "../game/skills";
import { clothesIn } from "../shared/avatar";
import { itemName } from "../shared/items";
import { LOOKS, type LooksRow, looksOf } from "./avatars";
import { BARN, COOP, buildingsView } from "./barns";
import { battleView } from "./battle";
import { handView } from "./casino";
import { dogsView } from "./dogs";
import { skillXps } from "./skills";

/** The most one admin change can add or remove (ADMIN-4). */
export const MAX_ADMIN_CHANGE = 9_999;

// The admin panel, docs/design/admin.md. Mounted at /api/v1/admin behind the session
// check; every call also needs the session's farm to be an admin (set on the server only). Unlike
// /api/v1/me, these name another player by their farm id, which is the point of the panel; the
// admin is still only ever the session's own farm.

export async function isAdmin(c: Context<AuthEnv>, farmId: string): Promise<boolean> {
  return !!(await c.env.DB.prepare("select 1 from admins where farm_id = ?").bind(farmId).first());
}

/** Rule 3: anyone else gets 403. */
export function adminOnly(): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    if (!(await isAdmin(c, c.get("farmId")))) return apiError(c, 403, "forbidden", "Admins only");
    await next();
  };
}

const PLAYERS = `
  select f.id, f.created_at as joinedAt, ch.user_name as userName, ch.icon_id as iconId,
         fp.name as farmName, fp.icon_id as farmIconId,
         ch.day_count as dayCount, ch.energy * (case ch.energy_x10 when 1 then 1 else 10 end) as energy, ch.health, ch.plots, ch.barns, ch.coops, ch.level, ${LOOKS},
         nullif(max(coalesce((select max(s.expires_at) - ${SESSION_TTL_MS} from sessions s where s.farm_id = f.id), 0), coalesce(f.last_played_at, 0)), 0) as lastPlayedAt
    from farms f
    left join characters ch on ch.farm_id = f.id
    left join farm_profiles fp on fp.farm_id = f.id`;

interface PlayerRow extends LooksRow {
  id: string;
  joinedAt: number;
  userName: string | null;
  iconId: string | null;
  farmName: string | null;
  farmIconId: string | null;
  dayCount: number | null;
  energy: number | null;
  health: number | null;
  plots: number | null;
  barns: number | null;
  coops: number | null;
  level: number | null;
  lastPlayedAt: number | null;
}

const toPlayer = (r: PlayerRow): AdminPlayer => ({
  id: r.id,
  userName: r.userName,
  iconId: r.iconId,
  ...looksOf(r),
  farmName: r.farmName,
  farmIconId: r.farmIconId,
  joinedAt: r.joinedAt,
  level: r.level, // docs/design/player.md
  // Sessions slide forward a year on every call (BE-23), so the newest one shows the last use; a farm
  // whose session moved on or logged out keeps when that was (docs/design/account.md).
  lastPlayedAt: r.lastPlayedAt,
  stats:
    r.userName === null
      ? null
      : { dayCount: r.dayCount!, energy: r.energy!, health: r.health!, plots: r.plots!, barns: r.barns!, coops: r.coops! },
});

/**
 * docs/design/admin.md: everything about a player, read with the game's own views and changing nothing.
 */
async function detailsOf(c: Context<AuthEnv>, id: string): Promise<AdminPlayerDetails | null> {
  const ch = await c.env.DB.prepare("select level, plots, day_count from characters where farm_id = ?").bind(id).first<{ level: number; plots: number; day_count: number }>();
  if (!ch) return null;
  const xp = await skillXps(c, id);
  const month = dateOf(ch.day_count).month;
  const [field, extra] = await Promise.all(
    ["field_slots", "plot_slots"].map((t) =>
      c.env.DB.prepare(`select slot, crop, planted_day as plantedDay, watered_days as wateredDays, last_watered_day as lastWateredDay, fruit_day as fruitDay from ${t} where farm_id = ?`)
        .bind(id)
        .all<SlotRow>(),
    ),
  );
  const rows = [...field!.results, ...extra!.results];
  const [barns, coops, dogs, battle, blackjack, letters] = await Promise.all([
    buildingsView(c, id, BARN),
    buildingsView(c, id, COOP),
    dogsView(c, id),
    battleView(c, id),
    handView(c, id),
    c.env.DB.prepare("select count(*) as n from mail where farm_id = ?").bind(id).first<{ n: number }>(),
  ]);
  return {
    level: ch.level,
    levelProgress: levelProgress(levelSum(xp)),
    skills: SKILL_IDS.map((s) => skillView(s, xp[s] ?? 0)),
    plots: Array.from({ length: ch.plots }, (_, i) => ({ plot: i + 1, slots: fieldView(rows, ch.day_count, i + 1) })),
    barns: (barns!.barns as BarnView[]) ?? [],
    coops: (coops!.coops as CoopView[]) ?? [],
    kennels: dogs!.kennels,
    dogs: dogs!.beds,
    battle,
    blackjack,
    letters: letters?.n ?? 0,
  };
}

async function playerAnswer(c: Context<AuthEnv>, id: string): Promise<AdminPlayerResponse | null> {
  const row = await c.env.DB.prepare(`${PLAYERS} where f.id = ?`).bind(id).first<PlayerRow>();
  if (!row) return null;
  const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?").bind(id).all<{ itemId: string; quantity: number }>();
  return { player: toPlayer(row), items: inventoryView(results), details: await detailsOf(c, id) };
}

export function adminRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();
  routes.use("*", adminOnly());

  // Every player, last played first (docs/design/admin.md; never played last, newest first); ?q= searches
  // character and farm names.
  routes.get("/players", async (c) => {
    const q = (c.req.query("q") ?? "").trim().toLowerCase().slice(0, 40);
    const where = q ? " where ch.user_name_key like ?1 or lower(fp.name) like ?1" : "";
    const stmt = c.env.DB.prepare(`${PLAYERS}${where} order by lastPlayedAt is null, lastPlayedAt desc, f.created_at desc limit 500`);
    const { results } = await (q ? stmt.bind(`%${q.replace(/[%_]/g, "")}%`) : stmt).all<PlayerRow>();
    const body: AdminPlayersResponse = { players: results.map(toPlayer) };
    return c.json(body);
  });

  routes.get("/players/:id", async (c) => {
    const answer = await playerAnswer(c, c.req.param("id"));
    if (!answer) return apiError(c, 404, "not_found", "No such player");
    return c.json(answer);
  });

  // Rule 1: add (change > 0) or remove (change < 0) up to 9,999 of any item or medal. A removal of
  // more than they have removes what's there. The change and its log entry are one batch.
  routes.post("/players/:id/items", async (c) => {
    let input: { itemId?: unknown; change?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const { itemId, change } = input;
    if (!isBagItemId(itemId)) return apiError(c, 400, "bad_request", "No such item");
    if (typeof change !== "number" || !Number.isInteger(change) || change === 0 || Math.abs(change) > MAX_ADMIN_CHANGE) {
      return apiError(c, 400, "bad_request", "Change 1 to 9,999, plus or minus");
    }
    const playerId = c.req.param("id");
    const before = await playerAnswer(c, playerId);
    if (!before) return apiError(c, 404, "not_found", "No such player");
    const had = before.items.find((i) => i.itemId === itemId)?.quantity ?? 0;
    // AVATAR-28: what they're wearing stays.
    const worn = (clothesIn(before.player.avatar) as string[]).includes(itemId) ? 1 : 0;
    const actual = change > 0 ? change : -Math.min(Math.max(0, had - worn), -change);
    if (change < 0 && worn && actual === 0) return apiError(c, 409, "being_worn", `They're wearing their ${itemName(itemId)}.`);
    const adminId = c.get("farmId");
    const admin = await c.env.DB.prepare("select user_name from characters where farm_id = ?").bind(adminId).first<{ user_name: string }>();
    const statements = [];
    if (change > 0) {
      statements.push(
        c.env.DB.prepare(
          "insert into inventory (farm_id, item_id, quantity) values (?1, ?2, ?3) on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity",
        ).bind(playerId, itemId, change),
        ...(isFish(itemId) ? [hadStatement(c.env.DB, playerId, itemId)] : []), // FISH-10
      );
    } else {
      // ADMIN-4: the most used tools go first.
      statements.push(
        c.env.DB.prepare("delete from tools where id in (select id from tools where farm_id = ?1 and item_id = ?2 order by uses_left limit ?3)").bind(playerId, itemId, -actual),
        c.env.DB.prepare("delete from inventory where farm_id = ?1 and item_id = ?2 and quantity <= ?3").bind(playerId, itemId, -actual),
        c.env.DB.prepare("update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = ?2 and quantity > ?3").bind(playerId, itemId, -actual),
      );
    }
    if (actual !== 0) {
      statements.push(
        c.env.DB.prepare(
          "insert into admin_log (id, admin_farm_id, admin_name, player_farm_id, player_name, item_id, change, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)",
        ).bind(crypto.randomUUID(), adminId, admin?.user_name ?? "(no character)", playerId, before.player.userName ?? "(no character)", itemId, actual, now()),
      );
    }
    await c.env.DB.batch(statements);
    if (change > 0) await pickIfFirst(c, playerId, itemId, change); // SKILL-13
    return c.json((await playerAnswer(c, playerId))!);
  });

  routes.get("/log", async (c) => {
    const { results } = await c.env.DB.prepare(
      "select id, admin_name as adminName, player_name as playerName, item_id as itemId, change, created_at as at from admin_log order by created_at desc, rowid desc limit 100",
    ).all<AdminLogResponse["entries"][number]>();
    const body: AdminLogResponse = { entries: results };
    return c.json(body);
  });

  return routes;
}
