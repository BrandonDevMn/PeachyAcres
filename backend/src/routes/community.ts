import { giftsOf, takeGift } from "./gifts";
import { LOOKS, type LooksRow, withLooks } from "./avatars";
import { toolsAfter } from "./tools";
import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { FIRST_PLAN, WEEK_MS, awards, goalOf, isGiftQuantity, nextPlan, ranking, weekStartOf } from "../game/community";
import { inventoryView } from "../game/inventory";
import { apiError } from "../http/errors";
import { medalOf } from "../shared/items";
import type { CommunityGiftResponse, CommunityResponse, Letter, GiftTakeResponse, MailResponse, MailTakeResponse } from "../shared/types";

// The Community Center and Mailbox, docs/design/community.md. Mounted at
// /api/v1/me/community and /api/v1/me/mail, behind the session check.

interface WeekRow {
  week_start: number;
  loop: number;
  step: number;
  /** Oak Wood and Trout only in weeks from before COMM-1 dropped them. */
  item_id: "wood-planks" | "stone" | "oak-wood" | "trout";
  goal: number;
  after_miss: number;
  settled: number;
}

interface GiverRow extends LooksRow {
  farmId: string;
  given: number;
  reachedAt: number;
  userName: string;
  iconId: string;
}

/** Everyone who gave in a week, with their character's name and picture. */
async function giversOf(c: Context<AuthEnv>, weekStart: number): Promise<GiverRow[]> {
  const { results } = await c.env.DB.prepare(
    `select g.farm_id as farmId, sum(g.quantity) as given, max(g.created_at) as reachedAt,
            ch.user_name as userName, ch.icon_id as iconId, ${LOOKS}
       from community_gifts g join characters ch on ch.farm_id = g.farm_id
      where g.week_start = ? group by g.farm_id`,
  )
    .bind(weekStart)
    .all<GiverRow>();
  return results;
}

const weekAt = (c: Context<AuthEnv>, start: number) =>
  c.env.DB.prepare("select * from community_weeks where week_start = ?").bind(start).first<WeekRow>();

/**
 * Rule 5: this week's row, made by the first call of the week. Making it settles the last week
 * played (its medal letters, once: one letter per farm per week) and picks the goal. Safe when
 * two calls arrive together: the inserts ignore a row that is already there.
 */
async function thisWeek(c: Context<AuthEnv>, now: number): Promise<WeekRow> {
  const start = weekStartOf(now);
  const found = await weekAt(c, start);
  if (found) return found;
  const prev = await c.env.DB.prepare("select * from community_weeks where week_start < ? order by week_start desc limit 1")
    .bind(start)
    .first<WeekRow>();
  let plan = FIRST_PLAN;
  let afterMiss = false;
  const statements = [];
  if (prev) {
    const givers = await giversOf(c, prev.week_start);
    const total = givers.reduce((sum, g) => sum + g.given, 0);
    const met = total >= prev.goal;
    const follows = prev.week_start === start - WEEK_MS;
    plan = nextPlan({ loop: prev.loop, step: prev.step }, met, follows);
    afterMiss = !(met && follows);
    if (!prev.settled) {
      for (const award of awards(givers, prev.goal, prev.loop)) {
        statements.push(
          c.env.DB.prepare(
            "insert into mail (id, farm_id, week_start, place, item_id, quantity, created_at) values (?, ?, ?, ?, ?, 1, ?) on conflict do nothing",
          ).bind(crypto.randomUUID(), award.farmId, prev.week_start, award.place, award.itemId, now),
        );
      }
      statements.push(c.env.DB.prepare("update community_weeks set settled = 1 where week_start = ?").bind(prev.week_start));
    }
  }
  const goal = goalOf(plan);
  statements.push(
    c.env.DB.prepare(
      "insert into community_weeks (week_start, loop, step, item_id, goal, after_miss) values (?, ?, ?, ?, ?, ?) on conflict do nothing",
    ).bind(start, plan.loop, plan.step, goal.itemId, goal.goal, afterMiss ? 1 : 0),
  );
  await c.env.DB.batch(statements);
  return (await weekAt(c, start))!;
}

async function communityView(c: Context<AuthEnv>, week: WeekRow): Promise<CommunityResponse> {
  const ranked = ranking(await giversOf(c, week.week_start));
  const total = ranked.reduce((sum, g) => sum + g.given, 0);
  const farmId = c.get("farmId");
  const mine = ranked.findIndex((g) => g.farmId === farmId);
  return {
    week: {
      startsAt: week.week_start,
      endsAt: week.week_start + WEEK_MS,
      itemId: week.item_id,
      goal: week.goal,
      total,
      reached: total >= week.goal,
      tier: week.loop,
      afterMiss: week.after_miss === 1,
    },
    // Rule 6: only character names, avatars and amounts.
    leaders: ranked.slice(0, 3).map(withLooks).map((g, i) => ({ place: i + 1, userName: g.userName, iconId: g.iconId, avatar: g.avatar, armor: g.armor, given: g.given })),
    you: { place: mine === -1 ? null : mine + 1, given: mine === -1 ? 0 : ranked[mine]!.given },
  };
}

async function backpack(c: Context<AuthEnv>, farmId: string) {
  const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?")
    .bind(farmId)
    .all<{ itemId: string; quantity: number }>();
  return inventoryView(results);
}

async function hasCharacter(c: Context<AuthEnv>, farmId: string) {
  return !!(await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(farmId).first());
}

export function communityRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    if (!(await hasCharacter(c, c.get("farmId")))) return apiError(c, 404, "not_found", "No character yet");
    return c.json(await communityView(c, await thisWeek(c, now())));
  });

  // Give some of this week's item. Everything offered is taken, even past the goal. The gift and
  // the items leaving the Bag are one transaction, each step under the same "has that many"
  // condition, so two gifts at once can never give more than the player has.
  routes.post("/gifts", async (c) => {
    let input: { quantity?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    if (!isGiftQuantity(input.quantity)) return apiError(c, 400, "bad_request", "Bad quantity");
    const quantity = input.quantity;
    const farmId = c.get("farmId");
    if (!(await hasCharacter(c, farmId))) return apiError(c, 404, "not_found", "No character yet");
    const at = now();
    const week = await thisWeek(c, at);
    const id = crypto.randomUUID();
    const given = "exists (select 1 from community_gifts where id = ?4)";
    const [gift] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into community_gifts (id, week_start, farm_id, quantity, created_at)
           select ?4, ?5, ?1, ?3, ?6 where exists (select 1 from inventory where farm_id = ?1 and item_id = ?2 and quantity >= ?3)`,
      ).bind(farmId, week.item_id, quantity, id, week.week_start, at),
      // Delete the last ones before subtracting (subtracting first could leave exactly N to delete).
      c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?2 and quantity = ?3 and ${given}`).bind(farmId, week.item_id, quantity, id),
      c.env.DB.prepare(`update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = ?2 and quantity > ?3 and ${given}`).bind(
        farmId,
        week.item_id,
        quantity,
        id,
      ),
    ]);
    if (!gift!.meta.changes) return apiError(c, 409, "not_enough", "You don't have that many.");
    const body: CommunityGiftResponse = { ...(await communityView(c, week)), items: await backpack(c, farmId) };
    return c.json(body);
  });

  return routes;
}

async function lettersOf(c: Context<AuthEnv>, farmId: string): Promise<Letter[]> {
  const { results } = await c.env.DB.prepare(
    "select id, place, item_id as itemId, quantity, week_start as weekStart from mail where farm_id = ? order by week_start desc, id",
  )
    .bind(farmId)
    .all<Omit<Letter, "tier">>();
  return results.map((l) => ({ ...l, tier: medalOf(l.itemId)!.tier }));
}

/** The whole Mailbox: Bonnie's letters, and guildmates' gifts (GUILD-10). */
const mailOf = async (c: Context<AuthEnv>, farmId: string): Promise<MailResponse> => ({ letters: await lettersOf(c, farmId), gifts: await giftsOf(c, farmId) });

export function mailRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();

  // Reading the mail also settles a finished week, so medals arrive without a visit to Bonnie.
  routes.get("/", async (c) => {
    await thisWeek(c, now());
    const body: MailResponse = await mailOf(c, c.get("farmId"));
    return c.json(body);
  });

  // Take a letter's medal: it moves to the Bag and the letter goes, together. Only the player's
  // own letter; a second take of the same letter finds nothing.
  routes.post("/takes", async (c) => {
    let input: { letterId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    if (typeof input.letterId !== "string" || input.letterId.length > 64) return apiError(c, 400, "bad_request", "Bad letter");
    const farmId = c.get("farmId");
    const [taken] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select farm_id, item_id, quantity from mail where id = ?1 and farm_id = ?2
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(input.letterId, farmId),
      c.env.DB.prepare("delete from mail where id = ?1 and farm_id = ?2").bind(input.letterId, farmId),
    ]);
    if (!taken!.meta.changes) return apiError(c, 404, "not_found", "No such letter");
    const body: MailTakeResponse = { letters: await lettersOf(c, farmId), items: await backpack(c, farmId) };
    return c.json(body);
  });

  // GUILD-10
  routes.post("/gifts", async (c) => {
    const input = (await c.req.json().catch(() => null)) as { giftId?: unknown } | null;
    const took = await takeGift(c, input?.giftId);
    if (took instanceof Response) return took;
    const farmId = c.get("farmId");
    const body: GiftTakeResponse = { ...(await mailOf(c, farmId)), items: await backpack(c, farmId), ...(await toolsAfter(c, farmId)), ...took };
    return c.json(body);
  });

  return routes;
}
