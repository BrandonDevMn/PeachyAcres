import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import type { JobDoneResponse, JobsResponse } from "../../src/shared/types";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// docs/design/news-board.md: the board, finishing jobs and hearts.

const app = createApp(() => NOW, picks(0)); // everyone who asks is Gill
let made = 0;

async function player({ day = 0, bag = {} as Record<string, number> } = {}) {
  const cookie = await signedInFarm();
  const { farm_id: farmId } = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!;
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `JobBee${700 + ++made}`, iconId: "fox" })).status).toBe(201);
  const setDay = (d: number) => env.DB.prepare("update characters set day_count = ? where farm_id = ?").bind(d, farmId).run();
  await setDay(day);
  for (const [item, n] of Object.entries(bag)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, item, n).run();
  const board = async () => (await (await call(app, "GET", "/api/v1/me/jobs", cookie)).json()) as JobsResponse;
  const give = (jobId: unknown) => call(app, "POST", "/api/v1/me/jobs/deliveries", cookie, { jobId });
  const bagNow = async () => Object.fromEntries((await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>()).results.map((r) => [r.item_id, r.quantity]));
  return { cookie, farmId, setDay, board, give, bagNow };
}
const items = (b: JobsResponse) => b.jobs.map((j) => j.itemId);

describe("NEWS-2, NEWS-3, NEWS-4: the board", () => {
  it("starts with three jobs, and asking again the same day changes nothing", async () => {
    const p = await player();
    const first = await p.board();
    expect(items(first)).toEqual(["wood-planks", "stone", "wood-planks"]);
    expect(first.jobs[1]).toMatchObject({ person: "gill", quantity: 10, pay: 22, daysLeft: 7 });
    expect(Object.keys(first.jobs[0]!).sort()).toEqual(["daysLeft", "id", "itemId", "pay", "person", "quantity"]);
    expect(await p.board()).toEqual(first);
    expect(first.hearts).toHaveLength(10);
    expect(first.hearts.every((h) => h.hearts === 0)).toBe(true);
  });

  it("two first calls at once fill it once", async () => {
    const p = await player();
    await Promise.all([p.board(), p.board(), p.board()]);
    expect(items(await p.board())).toEqual(["wood-planks", "stone", "wood-planks"]);
  });

  it("a finished job is replaced the next day, the item's turn going on", async () => {
    const p = await player({ bag: { stone: 10 } });
    const [, stone] = (await p.board()).jobs;
    expect((await p.give(stone!.id)).status).toBe(200);
    expect(items(await p.board())).toEqual(["wood-planks", "wood-planks"]);
    expect((await call(app, "POST", "/api/v1/me/sleep", p.cookie)).status).toBe(200);
    const next = await p.board();
    expect(items(next)).toEqual(["wood-planks", "wood-planks", "stone"]);
    expect(next.jobs.map((j) => j.daysLeft)).toEqual([6, 6, 7]);
  });

  it("a job's last day is its 7th; the day after, new ones take its place and no heart is lost", async () => {
    const p = await player({ day: 5, bag: { stone: 10 } });
    const first = await p.board();
    await p.give(first.jobs[1]!.id);
    await p.setDay(11);
    const last = await p.board();
    expect(last.jobs.map((j) => [j.itemId, j.daysLeft])).toEqual([["wood-planks", 1], ["wood-planks", 1], ["stone", 7]]);
    await p.setDay(12);
    const after = await p.board();
    expect(after.jobs.map((j) => [j.itemId, j.daysLeft])).toEqual([["stone", 6], ["wood-planks", 7], ["stone", 7]]);
    expect(after.hearts[0]).toEqual({ person: "gill", hearts: 0.25 });
  });

  it("NEWS-2: a Trout job from before they stopped can still be finished, for the pay it showed", async () => {
    const p = await player({ bag: { trout: 10 } });
    const { id } = (await p.board()).jobs[1]!;
    await env.DB.prepare("update jobs set item_id = 'trout', pay = 55 where id = ?").bind(id).run();
    expect((await p.board()).jobs[1]).toMatchObject({ itemId: "trout", pay: 55 });
    expect((await p.give(id)).status).toBe(200);
    expect(await p.bagNow()).toEqual({ gold: 55 });
  });

  it("needs a character", async () => {
    const cookie = await signedInFarm();
    expect((await call(app, "GET", "/api/v1/me/jobs", cookie)).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/jobs/deliveries", cookie, { jobId: "x" })).status).toBe(404);
  });
});

describe("NEWS-5: finishing a job", () => {
  it("takes the items, pays, adds a quarter heart, and costs 10 energy and no time", async () => {
    const p = await player({ bag: { stone: 13, gold: 5 } });
    const stats = () => env.DB.prepare("select energy, day_count from characters where farm_id = ?").bind(p.farmId).first();
    const before = await stats();
    const job = (await p.board()).jobs[1]!;
    const res = await p.give(job.id);
    expect(res.status).toBe(200);
    const body = (await res.json()) as JobDoneResponse;
    expect(body.goldEarned).toBe(22);
    expect(body.items).toEqual([{ itemId: "gold", quantity: 27 }, { itemId: "stone", quantity: 3 }]);
    expect(body.jobs.map((j) => j.id)).not.toContain(job.id);
    expect(body.hearts[0]).toEqual({ person: "gill", hearts: 0.25 });
    expect(await stats()).toEqual({ ...before, energy: (before!.energy as number) - 10 });
    expect(body.stats.energy.current).toBe((before!.energy as number) - 10);
  });

  it("with no energy: too_tired, and nothing changes", async () => {
    const p = await player({ bag: { stone: 10 } });
    await env.DB.prepare("update characters set energy = 0 where farm_id = ?").bind(p.farmId).run();
    const res = await p.give((await p.board()).jobs[1]!.id);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "too_tired", message: "Too tired to deliver." } });
    expect(await p.bagNow()).toEqual({ stone: 10 });
  });

  it("the last ones leave no empty stack; the first Peachies makes one", async () => {
    const p = await player({ bag: { "wood-planks": 10 } });
    await p.give((await p.board()).jobs[0]!.id);
    expect(await p.bagNow()).toEqual({ gold: 22 });
  });

  it("twenty of an item loses only ten", async () => {
    const p = await player({ bag: { stone: 20 } });
    await p.give((await p.board()).jobs[1]!.id);
    expect(await p.bagNow()).toEqual({ gold: 22, stone: 10 });
  });

  it("two taps at once pay once", async () => {
    const p = await player({ bag: { stone: 30 } });
    const { id } = (await p.board()).jobs[1]!;
    const answers = await Promise.all([p.give(id), p.give(id), p.give(id)]);
    expect(answers.map((r) => r.status).sort()).toEqual([200, 404, 404]);
    expect(await p.bagNow()).toEqual({ gold: 22, stone: 20 });
    expect((await p.board()).hearts[0]!.hearts).toBe(0.25);
  });

  it("refusals change nothing", async () => {
    const p = await player({ bag: { stone: 9 } });
    const board = await p.board();
    const short = await p.give(board.jobs[1]!.id);
    expect(short.status).toBe(409);
    expect(await short.json()).toMatchObject({ error: { code: "not_enough" } });
    expect((await p.give("nope")).status).toBe(404);
    expect((await p.give(7)).status).toBe(400);
    expect((await p.give("x".repeat(65))).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/jobs/deliveries", p.cookie, "{")).status).toBe(400);
    expect(await p.board()).toEqual(board);
    expect(await p.bagNow()).toEqual({ stone: 9 });
  });

  it("an expired job can't be finished, even before the board is read again", async () => {
    const p = await player({ bag: { stone: 10 } });
    const { id } = (await p.board()).jobs[1]!;
    await p.setDay(7);
    expect((await p.give(id)).status).toBe(404);
    expect(await p.bagNow()).toEqual({ stone: 10 });
  });
});

describe("NEWS-6: hearts", () => {
  it("stop at 10, and a job for someone full still pays", async () => {
    const p = await player({ bag: { stone: 10 } });
    await env.DB.prepare("insert into town_hearts (farm_id, person, hearts) values (?, 'gill', 10)").bind(p.farmId).run();
    const body = (await (await p.give((await p.board()).jobs[1]!.id)).json()) as JobDoneResponse;
    expect([body.goldEarned, body.hearts[0]!.hearts]).toEqual([22, 10]);
  });

  it("four jobs make a whole one, on top of what was earned before", async () => {
    const p = await player({ bag: { "wood-planks": 100, stone: 100 } });
    await env.DB.prepare("insert into town_hearts (farm_id, person, hearts) values (?, 'gill', 3)").bind(p.farmId).run();
    const seen: number[] = [];
    for (const day of [0, 1]) {
      await p.setDay(day);
      for (const { id } of (await p.board()).jobs) seen.push(((await (await p.give(id)).json()) as JobDoneResponse).hearts[0]!.hearts);
    }
    expect(seen).toEqual([3.25, 3.5, 3.75, 4, 4.25, 4.5]);
  });

  it("deleting the farm deletes its jobs and hearts", async () => {
    const p = await player({ bag: { stone: 10 } });
    await p.give((await p.board()).jobs[1]!.id);
    expect((await call(app, "DELETE", "/api/v1/me", p.cookie)).status).toBe(204);
    for (const table of ["jobs", "job_boards", "town_hearts"])
      expect((await env.DB.prepare(`select count(*) as n from ${table} where farm_id = ?`).bind(p.farmId).first<{ n: number }>())!.n).toBe(0);
  });
});
