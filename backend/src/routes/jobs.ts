import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import type { RandomInt } from "../game/character";
import { inventoryView } from "../game/inventory";
import { daysLeft, lastExpiredDay, newJobs } from "../game/jobs";
import { toStats } from "../game/stats";
import { statColumns } from "./energy-action";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { TOWNSPEOPLE, type Townsperson } from "../shared/townspeople";
import type { JobDoneResponse, JobsResponse, TownJob } from "../shared/types";

// The News Board's jobs and the town's hearts, docs/design/news-board.md. Mounted at
// /api/v1/me/jobs, behind the session check.

interface JobRow extends Omit<TownJob, "daysLeft"> {
  postedDay: number;
}

/** The player's day, or null before they have a character. */
async function todayOf(c: Context<AuthEnv>, farmId: string): Promise<number | null> {
  const row = await c.env.DB.prepare("select day_count as day from characters where farm_id = ?").bind(farmId).first<{ day: number }>();
  return row?.day ?? null;
}

const openJobs = async (c: Context<AuthEnv>, farmId: string, today: number) =>
  (
    await c.env.DB.prepare(
      // NEWS-2: a job Timber Woods posted before he left is Walter's.
      "select id, case person when 'timber' then 'walter' else person end as person, item_id as itemId, quantity, pay, posted_day as postedDay from jobs where farm_id = ? and posted_day > ? order by number",
    )
      .bind(farmId, lastExpiredDay(today))
      .all<JobRow>()
  ).results;

/**
 * NEWS-3: the first call of a game day clears expired jobs and fills the board. The board's row
 * only moves to a later day, and the new jobs need this request's mark on it, so two calls at once
 * fill it once.
 */
async function fillBoard(c: Context<AuthEnv>, farmId: string, today: number, randomInt: RandomInt) {
  const board = await c.env.DB.prepare("select filled_day as filledDay, posted from job_boards where farm_id = ?")
    .bind(farmId)
    .first<{ filledDay: number; posted: number }>();
  if (board && board.filledDay >= today) return;
  const jobs = newJobs(board?.posted ?? 0, (await openJobs(c, farmId, today)).length, randomInt);
  const mark = crypto.randomUUID();
  const mine = "exists (select 1 from job_boards where farm_id = ?1 and fill_mark = ?2)";
  await c.env.DB.batch([
    c.env.DB.prepare(
      `insert into job_boards (farm_id, filled_day, posted, fill_mark) values (?1, ?3, ?4, ?2)
       on conflict (farm_id) do update set filled_day = excluded.filled_day, posted = excluded.posted, fill_mark = excluded.fill_mark
         where job_boards.filled_day < excluded.filled_day`,
    ).bind(farmId, mark, today, (board?.posted ?? 0) + jobs.length),
    c.env.DB.prepare(`delete from jobs where farm_id = ?1 and posted_day <= ?3 and ${mine}`).bind(farmId, mark, lastExpiredDay(today)),
    ...jobs.map((j) =>
      c.env.DB.prepare(
        `insert into jobs (id, farm_id, number, person, item_id, quantity, pay, posted_day) select ?3, ?1, ?4, ?5, ?6, ?7, ?8, ?9 where ${mine}`,
      ).bind(farmId, mark, crypto.randomUUID(), j.number, j.person, j.itemId, j.quantity, j.pay, today),
    ),
  ]);
}

async function boardView(c: Context<AuthEnv>, farmId: string, today: number): Promise<JobsResponse> {
  const jobs = await openJobs(c, farmId, today);
  const { results } = await c.env.DB.prepare("select person, hearts from town_hearts where farm_id = ?")
    .bind(farmId)
    .all<{ person: Townsperson; hearts: number }>();
  const earned = new Map(results.map((r) => [r.person, r.hearts]));
  return {
    jobs: jobs.map(({ postedDay, ...job }) => ({ ...job, daysLeft: daysLeft(postedDay, today) })),
    hearts: TOWNSPEOPLE.map((person) => ({ person, hearts: earned.get(person) ?? 0 })),
  };
}

export function jobRoutes(randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const farmId = c.get("farmId");
    const today = await todayOf(c, farmId);
    if (today === null) return apiError(c, 404, "not_found", "No character yet");
    await fillBoard(c, farmId, today, randomInt);
    return c.json(await boardView(c, farmId, today));
  });

  // NEWS-5: the items go, and the Peachies and part of a heart come, in one write. The first statement marks
  // the job only if it's open and the player has the items; every other one needs that mark, so two
  // taps at once pay once.
  routes.post("/deliveries", async (c) => {
    let input: { jobId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    if (typeof input.jobId !== "string" || input.jobId.length > 64) return apiError(c, 400, "bad_request", "Bad job");
    const farmId = c.get("farmId");
    const today = await todayOf(c, farmId);
    const job = today === null ? undefined : (await openJobs(c, farmId, today)).find((j) => j.id === input.jobId);
    if (today === null || !job) return apiError(c, 404, "not_found", "That job is gone.");
    const mark = crypto.randomUUID();
    const mine = "exists (select 1 from jobs where id = ?2 and done_mark = ?3)";
    const [done] = await c.env.DB.batch([
      c.env.DB.prepare(
        `update jobs set done_mark = ?3 where id = ?2 and farm_id = ?1 and done_mark is null
           and exists (select 1 from inventory where farm_id = ?1 and item_id = ?4 and quantity >= ?5)
           and (select energy from characters where farm_id = ?1) >= ?6`,
      ).bind(farmId, job.id, mark, job.itemId, job.quantity, balance.jobs.energy),
      c.env.DB.prepare(`update characters set energy = energy - ?4 where farm_id = ?1 and ${mine}`).bind(farmId, job.id, mark, balance.jobs.energy),
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity) select ?1, 'gold', ?4 where ${mine}
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, job.id, mark, job.pay),
      // Delete the last ones before subtracting (docs/tech/backend.md, Gotchas).
      c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?4 and quantity = ?5 and ${mine}`).bind(farmId, job.id, mark, job.itemId, job.quantity),
      c.env.DB.prepare(`update inventory set quantity = quantity - ?5 where farm_id = ?1 and item_id = ?4 and quantity > ?5 and ${mine}`).bind(
        farmId,
        job.id,
        mark,
        job.itemId,
        job.quantity,
      ),
      // NEWS-6: part of a heart more, up to the most there are. SQLite keeps a fraction in an integer column as it is.
      c.env.DB.prepare(
        `insert into town_hearts (farm_id, person, hearts) select ?1, ?4, ?6 where ${mine}
         on conflict (farm_id, person) do update set hearts = min(?5, hearts + ?6)`,
      ).bind(farmId, job.id, mark, job.person, balance.jobs.maxHearts, balance.jobs.heartsPerJob),
      c.env.DB.prepare("delete from jobs where id = ?1 and done_mark = ?2").bind(job.id, mark),
    ]);
    if (!done!.meta.changes) {
      // Another tap may have finished it between the read and the write.
      const still = await c.env.DB.prepare("select 1 from jobs where id = ?").bind(job.id).first();
      if (!still) return apiError(c, 404, "not_found", "That job is gone.");
      const has = await c.env.DB.prepare("select 1 from inventory where farm_id = ? and item_id = ? and quantity >= ?").bind(farmId, job.itemId, job.quantity).first();
      return has ? apiError(c, 409, "too_tired", "Too tired to deliver.") : apiError(c, 409, "not_enough", "You don't have enough yet.");
    }
    const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?")
      .bind(farmId)
      .all<{ itemId: string; quantity: number }>();
    const character = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
    const body: JobDoneResponse = { ...(await boardView(c, farmId, today)), goldEarned: job.pay, stats: toStats(statColumns(character!), c.get("realMonth")), items: inventoryView(results) };
    return c.json(body);
  });

  return routes;
}
