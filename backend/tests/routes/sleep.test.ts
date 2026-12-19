import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { afterSleep } from "../../src/game/sleep";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/specs/022-sleep.md, AC-3, AC-4 and AC-6 (server side).

const app = createApp(() => NOW, () => 0);
const SLEEP = "/api/v1/me/sleep";
let sleepers = 0;

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

async function sleeper(): Promise<{ cookie: string; farmId: string }> {
  const cookie = await signedInFarm();
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `MossyBadger${700 + ++sleepers}`, iconId: "fox" })).status).toBe(201);
  const farmId = await farmIdOf(cookie);
  // Spec 041: nobody starts with a pole any more; this sleeper fishes too.
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'fishing-pole', 1)").bind(farmId).run();
  return { cookie, farmId };
}

describe("AC-3: sleeping adds a day and fills energy and health", () => {
  it("answers the new stats and date, and saves them", async () => {
    const { cookie, farmId } = await sleeper();
    await env.DB.prepare("update characters set energy = 0, health = 3 where farm_id = ?").bind(farmId).run();
    const res = await call(app, "POST", SLEEP, cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      stats: { energy: { current: 100, max: 100 }, health: { current: 10, max: 10 } },
      date: { dayCount: 1, year: 1, month: "sprong", day: 2 },
    });
    const row = await env.DB.prepare("select day_count, energy, health from characters where farm_id = ?").bind(farmId).first();
    expect(row).toEqual({ day_count: 1, energy: 100, health: 10 });
    // The SQL does what the pure rule says.
    expect(afterSleep({ dayCount: 0, energy: 0, energyMax: 100, health: 3, healthMax: 10 })).toMatchObject({ dayCount: 1, energy: 100, health: 10 });
  });

  it("works any time, even when full; nothing else changes", async () => {
    const { cookie, farmId } = await sleeper();
    const before = await env.DB.prepare("select user_name, icon_id from characters where farm_id = ?").bind(farmId).first();
    const items = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? order by item_id").bind(farmId).all();
    for (let i = 0; i < 3; i++) expect((await call(app, "POST", SLEEP, cookie)).status).toBe(200);
    expect(await env.DB.prepare("select day_count from characters where farm_id = ?").bind(farmId).first()).toEqual({ day_count: 3 });
    expect(await env.DB.prepare("select user_name, icon_id from characters where farm_id = ?").bind(farmId).first()).toEqual(before);
    expect((await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? order by item_id").bind(farmId).all()).results).toEqual(items.results);
  });

  it("an older character fills to its own maximum (10)", async () => {
    const { cookie, farmId } = await sleeper();
    await env.DB.prepare("update characters set energy = 2, energy_max = 10 where farm_id = ?").bind(farmId).run();
    const body = (await (await call(app, "POST", SLEEP, cookie)).json()) as { stats: unknown };
    expect(body.stats).toEqual({ energy: { current: 10, max: 10 }, health: { current: 10, max: 10 } });
  });

  it("no character is 404; signed out is 401", async () => {
    const res = await call(app, "POST", SLEEP, await signedInFarm());
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "not_found", message: "No character yet" } });
    expect((await call(app, "POST", SLEEP)).status).toBe(401);
  });
});

describe("AC-4: seasons turn by sleeping", () => {
  it.each([
    [29, { dayCount: 30, year: 1, month: "soomer", day: 1 }],
    [119, { dayCount: 120, year: 2, month: "sprong", day: 1 }],
  ])("from day %s", async (start, date) => {
    const { cookie, farmId } = await sleeper();
    await env.DB.prepare("update characters set day_count = ? where farm_id = ?").bind(start, farmId).run();
    expect(((await (await call(app, "POST", SLEEP, cookie)).json()) as { date: unknown }).date).toEqual(date);
  });
});

describe("AC-6: the new month's pond opens", () => {
  it("after sleeping into Summer, Puddlewick is closed and Sizzlewater is open", async () => {
    const { cookie, farmId } = await sleeper();
    await env.DB.prepare("update characters set day_count = 29 where farm_id = ?").bind(farmId).run();
    await call(app, "POST", SLEEP, cookie);
    expect((await call(app, "POST", "/api/v1/me/fishing/casts", cookie, { spotId: "puddlewick-pond" })).status).toBe(409);
    expect((await call(app, "POST", "/api/v1/me/fishing/casts", cookie, { spotId: "sizzlewater-pond" })).status).toBe(200);
  });
});
