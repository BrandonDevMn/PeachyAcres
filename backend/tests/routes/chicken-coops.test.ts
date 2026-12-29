import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/animals.md (server side): the barn pattern, for coops and chickens.

let farmers = 0;
const appWith = (...dice: number[]) => createApp(() => NOW, picks(...(dice.length ? dice : [0])));

async function farmer({ coops = 1, barns = 0, items = {} as Record<string, number>, energy = 1000, day = 3 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, barns, coops, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, ?, ?, 1)",
  )
    .bind(farmId, `Henkeeper ${++farmers}`, `henkeeper ${farmers}`, NOW, energy, day, barns, coops)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const qty = async (farmId: string, itemId: string) =>
  (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first<{ quantity: number }>())?.quantity ?? 0;
async function hen(farmId: string, coop: number, nest: number, name = "Nugget", fedDay: number | null = null) {
  const id = crypto.randomUUID();
  await env.DB.prepare("insert into chickens (id, farm_id, coop, nest, name, fed_day, created_at) values (?, ?, ?, ?, ?, ?, 0)").bind(id, farmId, coop, nest, name, fedDay).run();
  return id;
}

describe("ANIMAL-1, ANIMAL-3: coops", () => {
  it("start at none; the shape is pinned; Coop 1 costs 100 each even with barns (their own count)", async () => {
    const app = appWith();
    const { cookie, farmId } = await farmer({ coops: 0, barns: 3, items: { "wood-planks": 100, stone: 100, gold: 100 } });
    expect(await json(await call(app, "GET", "/api/v1/me/coops", cookie))).toEqual({ coops: [], nextCost: { "wood-planks": 100, stone: 100, gold: 100 } });
    const res = await call(app, "POST", "/api/v1/me/coops", cookie, { coop: 1 });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      coops: [{ coop: 1, nests: [null, null, null, null], trough: 0 }],
      nextCost: { "wood-planks": 200, stone: 200, gold: 200 },
      items: [],
    });
    expect((await env.DB.prepare("select barns, coops from characters where farm_id = ?").bind(farmId).first())).toEqual({ barns: 3, coops: 1 });
    expect((await json(await call(app, "POST", "/api/v1/me/coops", cookie, { coop: 1 }))).error).toEqual({ code: "already_have", message: "You already have Coop 1." });
    expect((await json(await call(app, "POST", "/api/v1/me/coops", cookie, { coop: 2 }))).error.message).toBe("You need 200 more Wood Planks, 200 more Stone, 200 more Peachies.");
    expect((await call(app, "POST", "/api/v1/me/coops", cookie, { coop: 3 })).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/coops", cookie, { barn: 2 })).status).toBe(400);
  });
});

describe("ANIMAL-4: chickens", () => {
  it("100 Peachies into the first open nest, with a random name", async () => {
    const { cookie } = await farmer({ items: { gold: 150 } });
    const body = await json(await call(appWith(1), "POST", "/api/v1/me/chickens", cookie));
    expect(body.chicken).toEqual({ id: expect.any(String), name: "Henrietta", fed: false, gatheredToday: false, coop: 1, nest: 1 });
    expect(body.coops[0].nests[0]).toMatchObject({ name: "Henrietta" });
    expect(body.items).toEqual([{ itemId: "gold", quantity: 50 }]);
  });

  it("no coop, full coops, too little Peachies", async () => {
    const none = await farmer({ coops: 0, barns: 1, items: { gold: 500 } });
    expect((await json(await call(appWith(), "POST", "/api/v1/me/chickens", none.cookie))).error).toEqual({ code: "no_coop", message: "Build a coop first. Walter Wall builds them." });
    const full = await farmer({ items: { gold: 500 } });
    for (const nest of [1, 2, 3, 4]) await hen(full.farmId, 1, nest);
    expect((await json(await call(appWith(), "POST", "/api/v1/me/chickens", full.cookie))).error).toEqual({ code: "coops_full", message: "Your coops are full." });
    const poor = await farmer({ items: { gold: 99 } });
    expect((await json(await call(appWith(), "POST", "/api/v1/me/chickens", poor.cookie))).error).toEqual({ code: "not_enough_gold", message: "A chicken costs 100 Peachies." });
  });
});

describe("ANIMAL-6, ANIMAL-7, ANIMAL-8: feeding and eggs", () => {
  it("fill the coop trough; sleeping feeds the chickens there, not the cows; eggs on 56+ with the Milk pail", async () => {
    const app = appWith(55);
    const { cookie, farmId } = await farmer({ barns: 1, items: { feed: 1, "milk-pail": 1 } });
    const chick = await hen(farmId, 1, 1);
    const cowId = crypto.randomUUID();
    await env.DB.prepare("insert into cows (id, farm_id, barn, stall, name, created_at) values (?, ?, 1, 1, 'Bessie', 0)").bind(cowId, farmId).run();
    const filled = await json(await call(app, "POST", "/api/v1/me/coops/troughs", cookie, { coop: 1 }));
    expect(filled.coops[0].trough).toBe(1);
    expect(filled.stats.energy.current).toBe(990);
    await call(app, "POST", "/api/v1/me/sleep", cookie);
    expect((await json(await call(app, "GET", "/api/v1/me/coops", cookie))).coops[0]).toMatchObject({ trough: 0, nests: [{ id: chick, fed: true }, null, null, null] });
    expect((await json(await call(app, "GET", "/api/v1/me/barns", cookie))).barns[0].stalls[0].fed).toBe(false);

    const got = await json(await call(app, "POST", "/api/v1/me/chickens/gatherings", cookie, { chickenId: chick }));
    expect(got.gathered).toEqual([{ chickenId: chick, egg: true }]);
    expect(got.coops[0].nests[0].gatheredToday).toBe(true);
    expect(await qty(farmId, "egg")).toBe(1);
    expect((await json(await call(app, "POST", "/api/v1/me/chickens/gatherings", cookie, { chickenId: chick }))).error).toEqual({
      code: "already_gathered",
      message: "Nugget's eggs were already gathered today.",
    });
  });

  it("an unfed chicken never lays; Gather all as far as energy goes; needs the pail; Daisy buys eggs", async () => {
    const { cookie, farmId } = await farmer({ items: { "milk-pail": 1 }, energy: 130 });
    const a = await hen(farmId, 1, 1, "Peep");
    const b = await hen(farmId, 1, 2, "Pip", 3);
    await hen(farmId, 1, 3, "Pippa");
    const all = await json(await call(appWith(99, 99), "POST", "/api/v1/me/chickens/gatherings", cookie, { coop: 1 }));
    expect(all.gathered).toEqual([
      { chickenId: a, egg: false },
      { chickenId: b, egg: true },
    ]);
    const bare = await farmer();
    const h = await hen(bare.farmId, 1, 1);
    expect((await json(await call(appWith(), "POST", "/api/v1/me/chickens/gatherings", bare.cookie, { chickenId: h }))).error).toEqual({
      code: "no_milk_pail",
      message: "You need the milk pail to gather eggs. Daisy has one for you in Peachyville.",
    });
    const tired = await farmer({ items: { "milk-pail": 1 }, energy: 0 });
    await hen(tired.farmId, 1, 1);
    expect((await json(await call(appWith(), "POST", "/api/v1/me/chickens/gatherings", tired.cookie, { coop: 1 }))).error.message).toBe("Too tired to gather eggs.");
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'egg', 3)").bind(bare.farmId).run();
    expect((await call(appWith(), "POST", "/api/v1/me/daisy/sales", bare.cookie, { itemId: "egg", quantity: 3 })).status).toBe(200);
    expect(await qty(bare.farmId, "gold")).toBe(30);
  });

  it("name a chicken or a coop, not both; unknown ones are 404", async () => {
    const { cookie } = await farmer({ items: { "milk-pail": 1 } });
    expect((await call(appWith(), "POST", "/api/v1/me/chickens/gatherings", cookie, {})).status).toBe(400);
    expect((await call(appWith(), "POST", "/api/v1/me/chickens/gatherings", cookie, { cowId: "x" })).status).toBe(400);
    expect((await call(appWith(), "POST", "/api/v1/me/chickens/gatherings", cookie, { chickenId: "nope" })).status).toBe(404);
    expect((await call(appWith(), "POST", "/api/v1/me/chickens/gatherings", cookie, { coop: 2 })).status).toBe(404);
  });
});

describe("ANIMAL-5: naming and moving", () => {
  it("rename and move between coops, like cows", async () => {
    const app = appWith();
    const { cookie, farmId } = await farmer({ coops: 2 });
    const chick = await hen(farmId, 1, 1, "Nugget", 3);
    expect((await json(await call(app, "POST", "/api/v1/me/chickens/names", cookie, { chickenId: chick, name: "Sir Cluck" }))).coops[0].nests[0].name).toBe("Sir Cluck");
    const moved = await json(await call(app, "POST", "/api/v1/me/chickens/moves", cookie, { chickenId: chick, coop: 2 }));
    expect(moved.coops[1].nests[0]).toMatchObject({ id: chick, fed: true });
    expect((await json(await call(app, "POST", "/api/v1/me/chickens/moves", cookie, { chickenId: chick, coop: 2 }))).error.message).toBe("That chicken is already in that coop.");
    for (const nest of [1, 2, 3, 4]) await hen(farmId, 1, nest);
    expect((await json(await call(app, "POST", "/api/v1/me/chickens/moves", cookie, { chickenId: chick, coop: 1 }))).error).toEqual({ code: "coops_full", message: "Coop 1 is full." });
  });

  it("deleting the account removes chickens and coop troughs", async () => {
    const app = appWith();
    const { cookie, farmId } = await farmer({ items: { feed: 1 } });
    await hen(farmId, 1, 1);
    await call(app, "POST", "/api/v1/me/coops/troughs", cookie, { coop: 1 });
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    const left = await env.DB.prepare("select (select count(*) from chickens where farm_id = ?1) + (select count(*) from coop_troughs where farm_id = ?1) as n").bind(farmId).first<{ n: number }>();
    expect(left!.n).toBe(0);
  });
});
