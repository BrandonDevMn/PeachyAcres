import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/smelters.md (server side).

const app = createApp(() => NOW, () => 0);
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function farmer(items: Record<string, number>, { energy = 500, health = 5 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, health, health_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, 10, 0, 1)")
    .bind(farmId, `Smith ${++players}`, `smith ${players}`, NOW, energy, health)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  return { cookie, farmId };
}
async function bag(farmId: string) {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
}
const statsOf = (farmId: string) => env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first<{ energy: number; health: number }>();

const SMELTERS = "/api/v1/me/smelters";
const S = balance.smelting;
const load = (cookie: string, body: object) => call(app, "POST", `${SMELTERS}/loads`, cookie, body);
const take = (cookie: string, body: object) => call(app, "POST", `${SMELTERS}/ingots`, cookie, body);
const own = (farmId: string, n: number) => env.DB.batch(Array.from({ length: n }, (_, i) => env.DB.prepare("insert into smelters (farm_id, number) values (?, ?)").bind(farmId, i + 1)));

describe("SMELT-1, SMELT-2: Walter builds smelters", () => {
  it("for Stone and Peachies, doubling, once per tap", async () => {
    const { cookie, farmId } = await farmer({ stone: 200, gold: 200 });
    expect(await json(await call(app, "GET", SMELTERS, cookie))).toEqual({ smelters: [], nextCost: { stone: S.firstCost, gold: S.firstCost } });
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", SMELTERS, cookie, { smelter: 1 })));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await bag(farmId)).toEqual({ stone: 200 - S.firstCost, gold: 200 - S.firstCost });
    const second = await json(await call(app, "POST", SMELTERS, cookie, { smelter: 2 }));
    expect(second).toMatchObject({ smelters: [{ smelter: 1, ore: null, ready: false }, { smelter: 2 }], nextCost: { stone: S.firstCost * 4, gold: S.firstCost * 4 } });
    expect(await bag(farmId)).toEqual({ stone: 50, gold: 50 });
  });

  it("refusals: short, already there, out of order, not a number, no character", async () => {
    const { cookie, farmId } = await farmer({ stone: 60, gold: 20 });
    const code = async (body: unknown) => (await json(await call(app, "POST", SMELTERS, cookie, body as object))).error;
    expect(await code({ smelter: 1 })).toEqual({ code: "not_enough", message: "You need 30 more Peachies." });
    expect((await code({ smelter: 2 })).code).toBe("bad_request");
    expect((await code({ smelter: "1" })).code).toBe("bad_request");
    await own(farmId, 1);
    expect((await code({ smelter: 1 })).code).not.toBeUndefined();
    expect(await bag(farmId)).toEqual({ stone: 60, gold: 20 });
    const nobody = await signedInFarm();
    expect((await call(app, "GET", SMELTERS, nobody)).status).toBe(404);
    expect((await call(app, "POST", SMELTERS, nobody, { smelter: 1 })).status).toBe(404);
    expect((await take(nobody, { all: true })).status).toBe(404);
  });
});

describe("SMELT-3, SMELT-4: an ore and a Coal become an ingot the next day", () => {
  it.each([["iron-ore", "iron-ingot"], ["gold-ore", "gold-ingot"], ["sand", "glass"]])("%s makes %s", async (ore, ingot) => {
    const { cookie, farmId } = await farmer({ [ore]: 1, coal: 1 });
    await own(farmId, 1);
    const loaded = await json(await load(cookie, { ore, smelter: 1 }));
    expect(loaded).toMatchObject({ count: 1, got: [], items: [], smelters: [{ smelter: 1, ore, ready: false }] });
    expect(loaded.stats.energy.current).toBe(500 - S.loadEnergy);
    expect((await json(await take(cookie, { smelter: 1 }))).error.code).toBe("not_ready");
    expect((await json(await load(cookie, { ore, smelter: 1 }))).error.code).toBe("already_full");
    await call(app, "POST", "/api/v1/me/sleep", cookie);
    // It waits as long as it takes.
    await call(app, "POST", "/api/v1/me/sleep", cookie);
    expect((await json(await call(app, "GET", SMELTERS, cookie))).smelters).toEqual([{ smelter: 1, ore, ready: true }]);
    const answers = await Promise.all([0, 1].map(() => take(cookie, { smelter: 1 })));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await bag(farmId)).toEqual({ [ingot]: 1 });
    expect((await statsOf(farmId))!.energy).toBe(1000 - S.takeEnergy);
  });
});

describe("SMELT-3: Wood Planks becomes Coal", () => {
  it("2 Wood Planks, no Coal needed, ready the next day; one is too few", async () => {
    const { cookie, farmId } = await farmer({ "wood-planks": 5 });
    await own(farmId, 3);
    expect(await json(await load(cookie, { ore: "wood-planks", all: true }))).toMatchObject({ count: 2, items: [{ itemId: "wood-planks", quantity: 1 }] });
    expect((await json(await load(cookie, { ore: "wood-planks", smelter: 3 }))).error).toEqual({ code: "not_enough", message: "You need 1 more Wood Planks." });
    await call(app, "POST", "/api/v1/me/sleep", cookie);
    expect(await json(await take(cookie, { all: true }))).toMatchObject({ count: 2, got: [{ itemId: "coal", quantity: 2 }] });
    expect(await bag(farmId)).toEqual({ "wood-planks": 1, coal: 2 });
  });

  it("a load of Oak Wood from before planks still comes out as Coal, and an older page that asks for one spends planks", async () => {
    const { cookie, farmId } = await farmer({ "wood-planks": 2, "oak-wood": 9 });
    await own(farmId, 2);
    await env.DB.prepare("update smelters set ore = 'oak-wood', loaded_day = 0 where farm_id = ? and number = 1").bind(farmId).run();
    expect((await json(await load(cookie, { ore: "oak-wood", smelter: 2 }))).smelters.map((s: { ore: string }) => s.ore)).toEqual(["wood-planks", "wood-planks"]);
    await call(app, "POST", "/api/v1/me/sleep", cookie);
    expect(await json(await take(cookie, { all: true }))).toMatchObject({ count: 2, got: [{ itemId: "coal", quantity: 2 }] });
    expect(await bag(farmId)).toEqual({ "oak-wood": 9, coal: 2 });
  });
});

describe("SMELT-5: all of them at once", () => {
  it("loads as many empty ones as the ore, Coal and energy go, and takes every ingot it has the energy for", async () => {
    const { cookie, farmId } = await farmer({ "iron-ore": 5, "gold-ore": 1, coal: 3 });
    await own(farmId, 4);
    await load(cookie, { ore: "gold-ore", smelter: 2 });
    const loaded = await json(await load(cookie, { ore: "iron-ore", all: true }));
    expect(loaded.count).toBe(2); // Coal runs out
    expect(loaded.smelters.map((s: { ore: string | null }) => s.ore)).toEqual(["iron-ore", "gold-ore", "iron-ore", null]);
    expect(await bag(farmId)).toEqual({ "iron-ore": 3 });
    await call(app, "POST", "/api/v1/me/sleep", cookie);
    await env.DB.prepare("update characters set energy = 20 where farm_id = ?").bind(farmId).run();
    const got = await json(await take(cookie, { all: true }));
    expect(got).toMatchObject({ count: 2, got: [{ itemId: "iron-ingot", quantity: 1 }, { itemId: "gold-ingot", quantity: 1 }] });
    expect(got.stats.energy.current).toBe(0);
    expect((await json(await take(cookie, { all: true }))).error.code).toBe("too_tired");
  });

  it("two Load alls at once never use what isn't there", async () => {
    const { cookie, farmId } = await farmer({ "iron-ore": 2, coal: 2 });
    await own(farmId, 4);
    await Promise.all([0, 1].map(() => load(cookie, { ore: "iron-ore", all: true })));
    expect(await bag(farmId)).toEqual({});
    expect((await statsOf(farmId))!.energy).toBe(480);
  });
});

describe("SMELT-6: refusals change nothing", () => {
  it("says what's wrong", async () => {
    const { cookie, farmId } = await farmer({ "iron-ore": 1 }, { energy: 0 });
    await own(farmId, 1);
    const code = async (body: object) => (await json(await load(cookie, body))).error.code;
    expect(await code({ ore: "stone", smelter: 1 })).toBe("bad_request");
    expect(await code({ ore: "iron-ore" })).toBe("bad_request");
    expect(await code({ ore: "iron-ore", smelter: 1, all: true })).toBe("bad_request");
    expect(await code({ ore: "iron-ore", smelter: 2 })).toBe("not_found");
    expect((await json(await load(cookie, { ore: "iron-ore", smelter: 1 }))).error).toEqual({ code: "not_enough", message: "You need 1 more Coal." });
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'coal', 1)").bind(farmId).run();
    expect(await code({ ore: "iron-ore", smelter: 1 })).toBe("too_tired");
    expect((await load(cookie, "nope" as never)).status).toBe(400);
    expect(await bag(farmId)).toEqual({ "iron-ore": 1, coal: 1 });
  });
});
