import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";
import { type ToolKind, toolsOf } from "../../src/shared/tools";

// Covers docs/design/animals.md (server side). Gather dice: picks(...) answers each roll.

/** TOWN-7: a tool's Stone to Diamond tiers as a shop lists them (tool-bonuses.test.ts pins the prices). */
const better = (kind: ToolKind) => toolsOf(kind).filter((t) => t.price).map(({ itemId, price }) => ({ itemId, price }));

let ranchers = 0;
/** A month without the animal blessing (TIME-8), for the usual 61+ roll. */
const NOVEMBER = Date.UTC(2026, 10, 20, 12);
const appWith = (...dice: number[]) => createApp(() => NOW, picks(...(dice.length ? dice : [0])));

async function rancher({ barns = 1, items = {} as Record<string, number>, energy = 1000, day = 3 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, barns, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, ?, 1)",
  )
    .bind(farmId, `Rancher ${++ranchers}`, `rancher ${ranchers}`, NOW, energy, day, barns)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const qty = async (farmId: string, itemId: string) =>
  (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first<{ quantity: number }>())?.quantity ?? 0;
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;
async function cowIn(farmId: string, barn: number, stall: number, name = "Bessie", fedDay: number | null = null) {
  const id = crypto.randomUUID();
  await env.DB.prepare("insert into cows (id, farm_id, barn, stall, name, fed_day, created_at) values (?, ?, ?, ?, ?, ?, 0)").bind(id, farmId, barn, stall, name, fedDay).run();
  return id;
}

describe("TOWN-2: Daisy Grazer's shop", () => {
  it("a free Milk pail, feed for 1 Peachy, and she buys milk for 20", async () => {
    const app = appWith();
    const { cookie, farmId } = await rancher({ items: { gold: 5, milk: 3 } });
    expect(await json(await call(app, "GET", "/api/v1/me/daisy", cookie))).toEqual({
      // TOWN-10\'s are in game/selling.test.ts.
      prices: expect.arrayContaining([
        { itemId: "milk", price: 20 },
        { itemId: "egg", price: 10 },
        { itemId: "mayonnaise", price: 45 },
        { itemId: "cheese", price: 55 },
      ]),
      stock: [
        { itemId: "milk-pail", price: 0 },
        ...better("milk-pail"),
        { itemId: "feed", price: 1 },
      ],
    });
    expect((await call(app, "POST", "/api/v1/me/daisy/purchases", cookie, { itemId: "milk-pail" })).status).toBe(200);
    expect((await call(app, "POST", "/api/v1/me/daisy/purchases", cookie, { itemId: "feed", quantity: 4 })).status).toBe(200);
    expect((await call(app, "POST", "/api/v1/me/daisy/sales", cookie, { itemId: "milk", quantity: 2 })).status).toBe(200);
    expect([await qty(farmId, "milk-pail"), await qty(farmId, "feed"), await qty(farmId, "gold"), await qty(farmId, "milk")]).toEqual([1, 4, 41, 1]);
  });
});

describe("ANIMAL-4: buying a cow", () => {
  it("250 Peachies, into the first open stall, with a random name; the shape is pinned", async () => {
    const { cookie, farmId } = await rancher({ barns: 2, items: { gold: 600 } });
    await cowIn(farmId, 1, 1);
    const res = await call(appWith(2), "POST", "/api/v1/me/cows", cookie);
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.cow).toEqual({ id: expect.any(String), name: "Pudding", fed: false, milkedToday: false, barn: 1, stall: 2 });
    expect(body.barns[0].stalls[1]).toEqual({ id: body.cow.id, name: "Pudding", fed: false, milkedToday: false });
    expect(body.barns).toHaveLength(2);
    expect(body.nextCost).toEqual({ "wood-planks": 600, stone: 600, gold: 600 });
    expect(body.items).toEqual([{ itemId: "gold", quantity: 350 }]);
  });

  it("no barn, full barns, or too little Peachies: 409, nothing changes", async () => {
    const none = await rancher({ barns: 0, items: { gold: 500 } });
    expect((await json(await call(appWith(), "POST", "/api/v1/me/cows", none.cookie))).error).toEqual({ code: "no_barn", message: "Build a barn first. Walter Wall builds them." });
    const full = await rancher({ items: { gold: 500 } });
    for (const stall of [1, 2, 3, 4]) await cowIn(full.farmId, 1, stall);
    expect((await json(await call(appWith(), "POST", "/api/v1/me/cows", full.cookie))).error.code).toBe("barns_full");
    const poor = await rancher({ items: { gold: 249 } });
    expect((await json(await call(appWith(), "POST", "/api/v1/me/cows", poor.cookie))).error).toEqual({ code: "not_enough_gold", message: "A cow costs 250 Peachies." });
    expect(await qty(poor.farmId, "gold")).toBe(249);
  });

  it("the exact price spends the last Peachies; two at once each get their own stall or a refusal, never one stall twice", async () => {
    const { cookie, farmId } = await rancher({ items: { gold: 500 } });
    const answers = await Promise.all([call(appWith(), "POST", "/api/v1/me/cows", cookie), call(appWith(), "POST", "/api/v1/me/cows", cookie)]);
    const ok = answers.filter((r) => r.status === 201).length;
    const cows = (await env.DB.prepare("select count(*) as n from cows where farm_id = ?").bind(farmId).first<{ n: number }>())!.n;
    expect(cows).toBe(ok);
    expect(await qty(farmId, "gold")).toBe(500 - 250 * ok);
  });

  it("needs a character", async () => {
    expect((await call(appWith(), "POST", "/api/v1/me/cows", await signedInFarm())).status).toBe(404);
  });
});

describe("ANIMAL-6, ANIMAL-7: the trough and sleeping", () => {
  it("filling takes 1 feed and 1 energy; a full trough is refused", async () => {
    const app = appWith();
    const { cookie, farmId } = await rancher({ items: { feed: 2 } });
    const res = await call(app, "POST", "/api/v1/me/barns/troughs", cookie, { barn: 1 });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.barns[0].trough).toBe(1);
    expect(body.stats.energy.current).toBe(990);
    expect(body.items).toEqual([{ itemId: "feed", quantity: 1 }]);
    expect((await json(await call(app, "POST", "/api/v1/me/barns/troughs", cookie, { barn: 1 }))).error.code).toBe("already_full");
    expect(await qty(farmId, "feed")).toBe(1);
  });

  it("no feed, no energy, a barn you don't have, a bad body", async () => {
    const app = appWith();
    const empty = await rancher();
    expect((await json(await call(app, "POST", "/api/v1/me/barns/troughs", empty.cookie, { barn: 1 }))).error.code).toBe("no_feed");
    const tired = await rancher({ items: { feed: 1 }, energy: 0 });
    expect((await json(await call(app, "POST", "/api/v1/me/barns/troughs", tired.cookie, { barn: 1 }))).error.code).toBe("too_tired");
    expect((await call(app, "POST", "/api/v1/me/barns/troughs", tired.cookie, { barn: 2 })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/barns/troughs", tired.cookie, "nope")).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/barns/troughs", await signedInFarm(), { barn: 1 })).status).toBe(404);
  });

  it("sleeping feeds every cow in a barn with a full trough, and empties it; other barns' cows stay unfed", async () => {
    const app = appWith();
    const { cookie, farmId } = await rancher({ barns: 2, items: { feed: 1 } });
    const fedCow = await cowIn(farmId, 1, 1);
    const fedToo = await cowIn(farmId, 1, 2);
    const hungry = await cowIn(farmId, 2, 1);
    await call(app, "POST", "/api/v1/me/barns/troughs", cookie, { barn: 1 });
    expect((await call(app, "POST", "/api/v1/me/sleep", cookie)).status).toBe(200);
    const barns = (await json(await call(app, "GET", "/api/v1/me/barns", cookie))).barns;
    expect(barns[0].trough).toBe(0);
    expect(barns[0].stalls.slice(0, 2).map((s: { id: string; fed: boolean }) => [s.id, s.fed])).toEqual([
      [fedCow, true],
      [fedToo, true],
    ]);
    expect(barns[1].stalls[0]).toMatchObject({ id: hungry, fed: false });
    // The next night without feed: not fed again.
    await call(app, "POST", "/api/v1/me/sleep", cookie);
    expect((await json(await call(app, "GET", "/api/v1/me/barns", cookie))).barns[0].stalls[0].fed).toBe(false);
  });
});

describe("ANIMAL-8: milking", () => {
  it("a fed cow gives milk on 61 or more, 6 energy, once a day", async () => {
    const { cookie, farmId } = await rancher({ items: { "milk-pail": 1 } });
    const cow = await cowIn(farmId, 1, 1, "Bessie", 3);
    const res = await call(appWith(60), "POST", "/api/v1/me/cows/milkings", cookie, { cowId: cow });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.milked).toEqual([{ cowId: cow, milk: true }]);
    expect(body.stats.energy.current).toBe(940);
    expect(body.items).toEqual([
      { itemId: "milk-pail", quantity: 1 },
      { itemId: "milk", quantity: 1 },
    ]);
    expect(body.barns[0].stalls[0]).toMatchObject({ milkedToday: true, fed: true });
    expect((await json(await call(appWith(60), "POST", "/api/v1/me/cows/milkings", cookie, { cowId: cow }))).error).toEqual({
      code: "already_milked",
      message: "Bessie was already milked today.",
    });
  });

  it("50 or less with a Wooden pail gives none (outside December), still 6 energy; an unfed cow never gives milk", async () => {
    const { cookie, farmId } = await rancher({ items: { "milk-pail": 1 } });
    const fed = await cowIn(farmId, 1, 1, "Bessie", 3);
    const unfed = await cowIn(farmId, 1, 2, "Mabel", 2);
    const november = createApp(() => NOVEMBER, picks(49));
    const miss = await json(await call(november, "POST", "/api/v1/me/cows/milkings", cookie, { cowId: fed }));
    expect(miss.milked).toEqual([{ cowId: fed, milk: false }]);
    const never = await json(await call(appWith(99), "POST", "/api/v1/me/cows/milkings", cookie, { cowId: unfed }));
    expect(never.milked).toEqual([{ cowId: unfed, milk: false }]);
    expect(await qty(farmId, "milk")).toBe(0);
    expect(await energyOf(farmId)).toBe(880);
  });

  it("Milk all: every cow in the barn not milked today, as far as energy goes", async () => {
    const { cookie, farmId } = await rancher({ items: { "milk-pail": 1 }, energy: 130 });
    const a = await cowIn(farmId, 1, 1, "Bessie", 3);
    const b = await cowIn(farmId, 1, 2, "Mabel", 3);
    await cowIn(farmId, 1, 3, "Dottie", 3);
    const body = await json(await call(appWith(99, 0), "POST", "/api/v1/me/cows/milkings", cookie, { barn: 1 }));
    expect(body.milked).toEqual([
      { cowId: a, milk: true },
      { cowId: b, milk: false },
    ]);
    expect(body.stats.energy.current).toBe(10);
    expect((await json(await call(appWith(99), "POST", "/api/v1/me/cows/milkings", cookie, { barn: 1 }))).error.code).toBe("too_tired");
  });

  it("Milk all with nothing left to milk answers with no cows milked", async () => {
    const { cookie } = await rancher({ items: { "milk-pail": 1 } });
    expect((await json(await call(appWith(), "POST", "/api/v1/me/cows/milkings", cookie, { barn: 1 }))).milked).toEqual([]);
  });

  it("needs the pail; a cow or a barn, not both; your own cow; a barn you have", async () => {
    const app = appWith();
    const { cookie, farmId } = await rancher();
    const cow = await cowIn(farmId, 1, 1);
    expect((await json(await call(app, "POST", "/api/v1/me/cows/milkings", cookie, { cowId: cow }))).error.code).toBe("no_milk_pail");
    expect((await call(app, "POST", "/api/v1/me/cows/milkings", cookie, {})).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/cows/milkings", cookie, { cowId: cow, barn: 1 })).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/cows/milkings", cookie, { cowId: "someone-else" })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/cows/milkings", cookie, { barn: 9 })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/cows/milkings", cookie, "nope")).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/cows/milkings", await signedInFarm(), { barn: 1 })).status).toBe(404);
  });

  it("two milkings of one cow at once milk it once", async () => {
    const { cookie, farmId } = await rancher({ items: { "milk-pail": 1 } });
    const cow = await cowIn(farmId, 1, 1, "Bessie", 3);
    const answers = await Promise.all([1, 2, 3].map(() => call(appWith(99), "POST", "/api/v1/me/cows/milkings", cookie, { cowId: cow })));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await qty(farmId, "milk")).toBe(1);
    expect(await energyOf(farmId)).toBe(940);
  });
});

describe("ANIMAL-5: naming and moving", () => {
  it("rename with docs/design/player.md's rules; names can repeat; only your own cow", async () => {
    const app = appWith();
    const { cookie, farmId } = await rancher();
    const cow = await cowIn(farmId, 1, 1);
    await cowIn(farmId, 1, 2, "Moo Moo");
    const res = await call(app, "POST", "/api/v1/me/cows/names", cookie, { cowId: cow, name: "  Moo   Moo " });
    expect(res.status).toBe(200);
    expect((await json(res)).barns[0].stalls[0].name).toBe("Moo Moo");
    expect((await json(await call(app, "POST", "/api/v1/me/cows/names", cookie, { cowId: cow, name: "Mo" }))).error).toEqual({ code: "invalid_name", message: "3 to 20 characters" });
    expect((await json(await call(app, "POST", "/api/v1/me/cows/names", cookie, { cowId: cow, name: 5 }))).error.code).toBe("invalid_name");
    expect((await call(app, "POST", "/api/v1/me/cows/names", cookie, { cowId: "nope", name: "Fine Name" })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/cows/names", cookie, "nope")).status).toBe(400);
  });

  it("move to another barn's first open stall, keeping fed and milked; refusals", async () => {
    const app = appWith();
    const { cookie, farmId } = await rancher({ barns: 3 });
    const cow = await cowIn(farmId, 1, 1, "Bessie", 3);
    await cowIn(farmId, 2, 1, "Mabel");
    const moved = await json(await call(app, "POST", "/api/v1/me/cows/moves", cookie, { cowId: cow, barn: 2 }));
    expect(moved.barns[0].stalls[0]).toBeNull();
    expect(moved.barns[1].stalls[1]).toMatchObject({ id: cow, fed: true });
    expect((await call(app, "POST", "/api/v1/me/cows/moves", cookie, { cowId: cow, barn: 2 })).status).toBe(400);
    for (const stall of [1, 2, 3, 4]) await cowIn(farmId, 3, stall);
    expect((await json(await call(app, "POST", "/api/v1/me/cows/moves", cookie, { cowId: cow, barn: 3 }))).error).toEqual({ code: "barns_full", message: "Barn 3 is full." });
    expect((await call(app, "POST", "/api/v1/me/cows/moves", cookie, { cowId: cow, barn: 4 })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/cows/moves", cookie, { cowId: "nope", barn: 1 })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/cows/moves", cookie, "nope")).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/cows/moves", await signedInFarm(), { cowId: cow, barn: 1 })).status).toBe(404);
  });

  it("deleting the account removes the cows and troughs", async () => {
    const app = appWith();
    const { cookie, farmId } = await rancher({ items: { feed: 1 } });
    await cowIn(farmId, 1, 1);
    await call(app, "POST", "/api/v1/me/barns/troughs", cookie, { barn: 1 });
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    const left = await env.DB.prepare("select (select count(*) from cows where farm_id = ?1) + (select count(*) from troughs where farm_id = ?1) as n").bind(farmId).first<{ n: number }>();
    expect(left!.n).toBe(0);
  });
});

describe("TIME-8: December: milk on 51 or more", () => {
  it("the test clock is in December, so a d100 of 51 milks a fed cow", async () => {
    const { cookie, farmId } = await rancher({ items: { "milk-pail": 1 } });
    const cow = await cowIn(farmId, 1, 1, "Bessie", 3);
    const body = await json(await call(appWith(50), "POST", "/api/v1/me/cows/milkings", cookie, { cowId: cow }));
    expect(body.milked).toEqual([{ cowId: cow, milk: true }]);
  });
});
