import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/alchemy.md (server side).

const app = createApp(() => NOW, () => 0);
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function farmer(items: Record<string, number>, { energy = 500, health = 5 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, health, health_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, 10, 0, 1)")
    .bind(farmId, `Wizard ${++players}`, `wizard ${players}`, NOW, energy, health)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  return { cookie, farmId };
}
async function bag(farmId: string) {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
}
const statsOf = (farmId: string) => env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first<{ energy: number; health: number }>();

const STANDS = "/api/v1/me/alchemy";
const A = balance.alchemy;
const load = (cookie: string, body: object) => call(app, "POST", `${STANDS}/loads`, cookie, { makes: "health-potion", ...body });
const take = (cookie: string, body: object) => call(app, "POST", `${STANDS}/potions`, cookie, body);
const sleep = (cookie: string) => call(app, "POST", "/api/v1/me/sleep", cookie);
const own = (farmId: string, n: number) => env.DB.batch(Array.from({ length: n }, (_, i) => env.DB.prepare("insert into alchemy_stands (farm_id, number) values (?, ?)").bind(farmId, i + 1)));

describe("ALCH-1, ALCH-2: the wizard sells alchemy stands", () => {
  it("for Glass, Stone and Peachies, all three doubling, once per tap", async () => {
    expect(A.firstCost).toEqual({ glass: 5, stone: 25, gold: 250 });
    const { cookie, farmId } = await farmer({ glass: 15, stone: 75, gold: 750 });
    expect(await json(await call(app, "GET", STANDS, cookie))).toEqual({ stands: [], nextCost: A.firstCost });
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", STANDS, cookie, { stand: 1 })));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await bag(farmId)).toEqual({ glass: 10, stone: 50, gold: 500 });
    const second = await json(await call(app, "POST", STANDS, cookie, { stand: 2 }));
    expect(second).toMatchObject({ stands: [{ stand: 1, making: null, ready: false }, { stand: 2 }], nextCost: { glass: 20, stone: 100, gold: 1000 }, items: [] });
    expect((await json(await call(app, "POST", STANDS, cookie, { stand: 2 }))).error).toEqual({ code: "already_have", message: "You already have Stand 2." });
    expect((await json(await call(app, "POST", STANDS, cookie, { stand: 3 }))).error.code).toBe("not_enough");
    expect((await json(await call(app, "POST", STANDS, cookie, { stand: 5 }))).error.message).toBe("Build the alchemy stands in order.");
  });
});

describe("ALCH-2, ALCH-3: a Health Potion, ready the next day", () => {
  it("from a Coal, a Glass Bottle and a Trout, or any Common fish the player picks", async () => {
    expect(A.recipes).toEqual({ "health-potion": { coal: 1, "glass-bottle": 1, trout: 1 } });
    const { cookie, farmId } = await farmer({ coal: 2, "glass-bottle": 2, trout: 1, "mudpie-minnow": 1 });
    await own(farmId, 2);
    const loaded = await json(await load(cookie, { stand: 1, with: "mudpie-minnow" }));
    expect(loaded).toMatchObject({ count: 1, got: [], stands: [{ stand: 1, making: "health-potion", ready: false }, { making: null }] });
    expect(loaded.stats.energy.current).toBe(500 - A.loadEnergy);
    expect(await bag(farmId)).toEqual({ coal: 1, "glass-bottle": 1, trout: 1 });
    expect((await load(cookie, { stand: 2 })).status).toBe(200);
    expect((await json(await take(cookie, { stand: 1 }))).error.code).toBe("not_ready");
    await sleep(cookie);
    expect(await json(await take(cookie, { all: true }))).toMatchObject({ count: 2, got: [{ itemId: "health-potion", quantity: 2 }], stands: [{ making: null }, { making: null }] });
    expect(await bag(farmId)).toEqual({ "health-potion": 2 });
    expect((await statsOf(farmId))!.energy).toBe(1000 - 2 * A.takeEnergy);
  });

  it("refuses a rarer fish, anything else, and too little of something; nothing changes", async () => {
    const { cookie, farmId } = await farmer({ coal: 1, "glass-bottle": 1, "clover-carp": 1 });
    await own(farmId, 1);
    const error = async (body: object) => (await json(await load(cookie, body))).error;
    for (const fish of ["clover-carp", "coal", 5]) expect(await error({ stand: 1, with: fish })).toEqual({ code: "bad_request", message: "That can't go in it" });
    expect((await error({ stand: 1, makes: "coffee" })).message).toBe("An alchemy stand can't make that");
    expect(await error({ stand: 1 })).toEqual({ code: "not_enough", message: "You need 1 more Trout." });
    expect(await bag(farmId)).toEqual({ coal: 1, "glass-bottle": 1, "clover-carp": 1 });
  });
});

describe("ALCH-4: drinking a Health Potion", () => {
  const drink = (cookie: string) => call(app, "POST", "/api/v1/me/inventory/meals", cookie, { itemId: "health-potion" });
  it("gives 10 health and no energy, never past the maximum", async () => {
    expect(balance.food["health-potion"]).toEqual({ health: 10, energy: 0 });
    const { cookie, farmId } = await farmer({ "health-potion": 1 }, { health: 3 });
    expect(await json(await drink(cookie))).toMatchObject({ health: 7, energy: 0, items: [] });
    expect(await statsOf(farmId)).toEqual({ health: 10, energy: 500 });
  });
  it("isn't wasted at full health, however tired", async () => {
    const { cookie, farmId } = await farmer({ "health-potion": 1 }, { health: 10, energy: 0 });
    expect((await json(await drink(cookie))).error).toEqual({ code: "not_hungry", message: "Your health is full." });
    expect(await bag(farmId)).toEqual({ "health-potion": 1 });
  });
});
