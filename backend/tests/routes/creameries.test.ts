import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/creameries.md (server side).

const app = createApp(() => NOW, () => 0);
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function farmer(items: Record<string, number>, { energy = 500, health = 5 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, health, health_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, 10, 0, 1)")
    .bind(farmId, `Dairy ${++players}`, `dairy ${players}`, NOW, energy, health)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  return { cookie, farmId };
}
async function bag(farmId: string) {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
}
const statsOf = (farmId: string) => env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first<{ energy: number; health: number }>();

const CREAMERIES = "/api/v1/me/creameries";
const C = balance.creamery;
const load = (cookie: string, body: object) => call(app, "POST", `${CREAMERIES}/loads`, cookie, body);
const take = (cookie: string, body: object) => call(app, "POST", `${CREAMERIES}/products`, cookie, body);
const sleep = (cookie: string) => call(app, "POST", "/api/v1/me/sleep", cookie);
const own = (farmId: string, n: number) => env.DB.batch(Array.from({ length: n }, (_, i) => env.DB.prepare("insert into creameries (farm_id, number) values (?, ?)").bind(farmId, i + 1)));

describe("CREAM-1, CREAM-2: Walter builds creameries", () => {
  it("for Oak Wood, Stone and Peachies, doubling, once per tap", async () => {
    expect(C.firstCost).toBe(50);
    const { cookie, farmId } = await farmer({ "oak-wood": 200, stone: 200, gold: 200 });
    expect(await json(await call(app, "GET", CREAMERIES, cookie))).toEqual({ creameries: [], nextCost: { "oak-wood": 50, stone: 50, gold: 50 } });
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", CREAMERIES, cookie, { creamery: 1 })));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await bag(farmId)).toEqual({ "oak-wood": 150, stone: 150, gold: 150 });
    const second = await json(await call(app, "POST", CREAMERIES, cookie, { creamery: 2 }));
    expect(second).toMatchObject({ creameries: [{ creamery: 1, making: null, ready: false }, { creamery: 2 }], nextCost: { "oak-wood": 200, stone: 200, gold: 200 } });
    expect(await bag(farmId)).toEqual({ "oak-wood": 50, stone: 50, gold: 50 });
    expect((await json(await call(app, "POST", CREAMERIES, cookie, { creamery: 2 }))).error).toEqual({ code: "already_have", message: "You already have Creamery 2." });
    expect((await json(await call(app, "POST", CREAMERIES, cookie, { creamery: 3 }))).error.code).toBe("not_enough");
  });
});

describe("CREAM-3, CREAM-4: Milk and one more thing, ready the next day", () => {
  it("the recipes", () => {
    expect(C.recipes).toEqual({ mayonnaise: { milk: 1, egg: 1 }, cheese: { milk: 1, thistle: 1 }, yogurt: { milk: 1, honey: 1 } });
  });

  it.each([["mayonnaise", "egg"], ["cheese", "thistle"], ["yogurt", "honey"]])("%s from Milk and %s", async (makes, from) => {
    const { cookie, farmId } = await farmer({ milk: 1, [from]: 1 });
    await own(farmId, 1);
    const loaded = await json(await load(cookie, { makes, creamery: 1 }));
    expect(loaded).toMatchObject({ count: 1, got: [], items: [], creameries: [{ creamery: 1, making: makes, ready: false }] });
    expect(loaded.stats.energy.current).toBe(500 - C.loadEnergy);
    expect((await json(await take(cookie, { creamery: 1 }))).error.code).toBe("not_ready");
    expect((await json(await load(cookie, { makes, creamery: 1 }))).error).toEqual({ code: "already_full", message: "That creamery is already full." });
    await sleep(cookie);
    await sleep(cookie); // it waits as long as it takes
    expect((await json(await call(app, "GET", CREAMERIES, cookie))).creameries).toEqual([{ creamery: 1, making: makes, ready: true }]);
    const answers = await Promise.all([0, 1].map(() => take(cookie, { creamery: 1 })));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await bag(farmId)).toEqual({ [makes]: 1 });
    expect((await statsOf(farmId))!.energy).toBe(1000 - C.takeEnergy);
  });
});

describe("CREAM-5: all of them at once", () => {
  it("loads as many as the things go, and takes as many as the energy does", async () => {
    const { cookie, farmId } = await farmer({ milk: 3, egg: 5, thistle: 1 });
    await own(farmId, 4);
    await load(cookie, { makes: "cheese", creamery: 2 });
    const loaded = await json(await load(cookie, { makes: "mayonnaise", all: true }));
    expect(loaded.count).toBe(2); // Milk runs out
    expect(loaded.creameries.map((c: { making: string | null }) => c.making)).toEqual(["mayonnaise", "cheese", "mayonnaise", null]);
    expect(await bag(farmId)).toEqual({ egg: 3 });
    await sleep(cookie);
    await env.DB.prepare("update characters set energy = 20 where farm_id = ?").bind(farmId).run();
    expect(await json(await take(cookie, { all: true }))).toMatchObject({ count: 2, got: [{ itemId: "mayonnaise", quantity: 1 }, { itemId: "cheese", quantity: 1 }] });
    expect((await json(await take(cookie, { all: true }))).error).toEqual({ code: "too_tired", message: "Too tired to empty a creamery." });
  });

  it("two Load alls at once never use what isn't there", async () => {
    const { cookie, farmId } = await farmer({ milk: 2, egg: 2 });
    await own(farmId, 4);
    await Promise.all([0, 1].map(() => load(cookie, { makes: "mayonnaise", all: true })));
    expect(await bag(farmId)).toEqual({});
    expect((await statsOf(farmId))!.energy).toBe(480);
  });
});

describe("CREAM-6, CREAM-7: refusals change nothing", () => {
  it("says what's wrong, Honey included", async () => {
    const { cookie, farmId } = await farmer({ milk: 1 }, { energy: 0 });
    await own(farmId, 1);
    const error = async (body: object) => (await json(await load(cookie, body))).error;
    for (const makes of ["milk", "iron-ore", "constructor", undefined]) expect((await error({ makes, creamery: 1 })).code).toBe("bad_request");
    expect((await error({ makes: "cheese" })).code).toBe("bad_request");
    expect((await error({ makes: "cheese", creamery: 2 })).code).toBe("not_found");
    expect(await error({ makes: "yogurt", creamery: 1 })).toEqual({ code: "not_enough", message: "You need 1 more Honey." });
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'egg', 1)").bind(farmId).run();
    expect((await error({ makes: "mayonnaise", creamery: 1 })).code).toBe("too_tired");
    expect(await bag(farmId)).toEqual({ milk: 1, egg: 1 });
    expect((await call(app, "GET", CREAMERIES, await signedInFarm())).status).toBe(404);
  });
});

describe("COOK-4, COOK-7: what the farm's dairy gives", () => {
  it.each([["milk", 1, 60], ["yogurt", 5, 400], ["cheese", 8, 450]])("%s: +%i health, +%i energy", async (itemId, health, energy) => {
    const { cookie, farmId } = await farmer({ [itemId]: 1 }, { health: 1 });
    expect(await json(await call(app, "POST", "/api/v1/me/inventory/meals", cookie, { itemId }))).toMatchObject({ itemId, health, energy, items: [] });
    expect(await statsOf(farmId)).toEqual({ health: 1 + health, energy: 500 + energy });
  });
  it.each(["egg", "mayonnaise", "honey", "thistle"])("%s can't be eaten", async (itemId) => {
    const { cookie, farmId } = await farmer({ [itemId]: 1 });
    expect((await call(app, "POST", "/api/v1/me/inventory/meals", cookie, { itemId })).status).toBe(400);
    expect(await bag(farmId)).toEqual({ [itemId]: 1 });
  });
});

describe("TOWN-2: Daisy buys Mayonnaise and Cheese", () => {
  it.each([["mayonnaise", 45], ["cheese", 115]])("%s for %i", async (itemId, price) => {
    const { cookie, farmId } = await farmer({ [itemId]: 1 });
    expect((await call(app, "POST", "/api/v1/me/daisy/sales", cookie, { itemId, quantity: 1 })).status).toBeLessThan(300);
    expect(await bag(farmId)).toEqual({ gold: price });
  });
  it("nobody buys Yogurt or Honey", () => {
    expect(Object.values(balance.shops.buys).some((b) => "yogurt" in b || "honey" in b)).toBe(false);
  });
});
