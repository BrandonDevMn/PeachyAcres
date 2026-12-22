import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/dogs.md (server side). Dice are raw: a d100 of N is N - 1.

let owners = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function owner({ items = {} as Record<string, number>, energy = 100, beds = 0, day = 4 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, dog_beds) values (?, ?, ?, 'fox', ?, ?, 100, ?, ?)",
  )
    .bind(farmId, `Dog Owner ${++owners}`, `dog owner ${owners}`, NOW, energy, day, beds)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

async function dogIn(farmId: string, bed: number, name = "Biscuit", day: number | null = null) {
  // DOG-8: its owner has the Milk pail, so it can go on adventures.
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'milk-pail', 1) on conflict do nothing").bind(farmId).run();
  const id = crypto.randomUUID();
  await env.DB.prepare("insert into dogs (id, farm_id, bed, name, coat, adventure_day, fed_day, created_at) values (?, ?, ?, ?, 'blenheim', ?, 4, 0)").bind(id, farmId, bed, name, day).run();
  return id;
}

const qty = async (farmId: string, itemId: string) =>
  (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first<{ quantity: number }>())?.quantity ?? 0;
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;

describe("DOG-1: Walter builds dog beds", () => {
  it("50 Oak Wood + 50 Gold, then double; in order; short says what's missing", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ items: { "oak-wood": 150, gold: 120 } });
    expect(await json(await call(app, "GET", "/api/v1/me/dogs", cookie))).toEqual({ beds: [], nextCost: { "oak-wood": 50, gold: 50 } });
    expect((await call(app, "POST", "/api/v1/me/dogs/beds", cookie, { bed: 2 })).status).toBe(400);
    const res = await call(app, "POST", "/api/v1/me/dogs/beds", cookie, { bed: 1 });
    expect(res.status).toBe(201);
    const built = await json(res);
    expect(built.beds).toEqual([{ bed: 1, dog: null }]);
    expect(built.nextCost).toEqual({ "oak-wood": 100, gold: 100 });
    expect([await qty(farmId, "oak-wood"), await qty(farmId, "gold")]).toEqual([100, 70]);
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/beds", cookie, { bed: 1 }))).toEqual({ error: { code: "already_have", message: "You already have Dog bed 1." } });
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/beds", cookie, { bed: 2 }))).toEqual({ error: { code: "not_enough", message: "You need 30 more Gold." } });
    for (const bad of [{}, { bed: 0 }, { bed: "1" }]) expect((await call(app, "POST", "/api/v1/me/dogs/beds", cookie, bad)).status).toBe(400);
  });

  it("two builds at once build one", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ items: { "oak-wood": 500, gold: 500 } });
    const results = await Promise.all([1, 2].map(() => call(app, "POST", "/api/v1/me/dogs/beds", cookie, { bed: 1 })));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect([await qty(farmId, "oak-wood"), await qty(farmId, "gold")]).toEqual([450, 450]);
  });
});

describe("DOG-2, DOG-3: Daisy sells Cavaliers", () => {
  it("200 Gold into the first empty bed, the chosen coat, a name from the list", async () => {
    const app = createApp(() => NOW, picks(3));
    const { cookie, farmId } = await owner({ items: { gold: 450 }, beds: 2 });
    const res = await call(app, "POST", "/api/v1/me/dogs", cookie, { coat: "black-tan" });
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.dog).toEqual({ id: expect.any(String), name: "Pippin", coat: "black-tan", wentToday: false, fed: false, trough: 0, bed: 1 });
    expect(body.beds[1]).toEqual({ bed: 2, dog: null });
    expect(await qty(farmId, "gold")).toBe(250);
    expect((await json(await call(app, "POST", "/api/v1/me/dogs", cookie, {}))).dog).toMatchObject({ coat: "blenheim", bed: 2 }); // Blenheim when none is named
    expect(await json(await call(app, "POST", "/api/v1/me/dogs", cookie, { coat: "blenheim" }))).toEqual({
      error: { code: "no_bed", message: "Every bed is spoken for, sugar—ask Walter to make another!" },
    });
    expect((await call(app, "POST", "/api/v1/me/dogs", cookie, { coat: "merle" })).status).toBe(400);
  });

  it("no bed, no dog; not enough Gold says the price", async () => {
    const app = createApp(() => NOW, picks(0));
    const none = await owner({ items: { gold: 500 } });
    expect((await json(await call(app, "POST", "/api/v1/me/dogs", none.cookie, { coat: "blenheim" }))).error.code).toBe("no_bed");
    const poor = await owner({ items: { gold: 199 }, beds: 1 });
    expect(await json(await call(app, "POST", "/api/v1/me/dogs", poor.cookie, { coat: "blenheim" }))).toEqual({ error: { code: "not_enough_gold", message: "A Cavalier costs 200 Gold." } });
  });

  it("two purchases at once for one bed: one dog, one charge", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ items: { gold: 1000 }, beds: 1 });
    const results = await Promise.all([1, 2].map(() => call(app, "POST", "/api/v1/me/dogs", cookie, { coat: "blenheim" })));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await qty(farmId, "gold")).toBe(800);
  });

  it("rename: the rules for names; someone else's dog is not found", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ beds: 1 });
    const id = await dogIn(farmId, 1);
    expect((await json(await call(app, "POST", "/api/v1/me/dogs/names", cookie, { dogId: id, name: "  Lady  Grey " }))).beds[0].dog.name).toBe("Lady Grey");
    expect((await json(await call(app, "POST", "/api/v1/me/dogs/names", cookie, { dogId: id, name: "x" }))).error.code).toBe("invalid_name");
    expect((await json(await call(app, "POST", "/api/v1/me/dogs/names", cookie, { dogId: id }))).error.code).toBe("invalid_name");
    expect((await call(app, "POST", "/api/v1/me/dogs/names", cookie, "nope")).status).toBe(400);
    const other = await owner();
    expect((await call(app, "POST", "/api/v1/me/dogs/names", other.cookie, { dogId: id, name: "Mine" })).status).toBe(404);
  });
});

describe("DOG-4, DOG-5: adventures", () => {
  it("one dog: 5 energy, a find on 51+ (here Stone), 1 Ranching XP; once a day", async () => {
    const app = createApp(() => NOW, picks(50, 1));
    const { cookie, farmId } = await owner({ beds: 1 });
    const id = await dogIn(farmId, 1, "Waffles");
    const body = await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id }));
    expect(body.adventures).toEqual([{ dogId: id, found: { itemId: "stone", quantity: 1 } }]);
    expect(body.beds[0].dog.wentToday).toBe(true);
    expect(body.stats.energy.current).toBe(95);
    expect(body.skill).toMatchObject({ skill: "ranching", xp: 1 });
    expect(body.characterLevel).toEqual({ level: 1, leveledUp: false });
    expect(await qty(farmId, "stone")).toBe(1);
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id }))).toEqual({
      error: { code: "already_went", message: "Waffles has already had today’s adventure." },
    });
    expect(await energyOf(farmId)).toBe(95);
  });

  it("Send all: refuses unless every ready dog can go, then sends them all", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ beds: 4, energy: 12 });
    await dogIn(farmId, 1, "Biscuit", 4); // already went today
    const a = await dogIn(farmId, 2, "Maple");
    const b = await dogIn(farmId, 3, "Clover");
    const c = await dogIn(farmId, 4, "Teddy");
    const refused = await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { all: true }));
    expect(refused).toEqual({ error: { code: "too_tired", message: "You need 15 energy to send every ready dog." } });
    expect(await energyOf(farmId)).toBe(12);
    await env.DB.prepare("update characters set energy = 15 where farm_id = ?").bind(farmId).run();
    const body = await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { all: true }));
    expect(body.adventures).toEqual([
      { dogId: a, found: null },
      { dogId: b, found: null },
      { dogId: c, found: null },
    ]);
    expect(await energyOf(farmId)).toBe(0);
  });

  it("refusals: tired, no dog, bad input; yesterday's adventure doesn't count", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ beds: 1, energy: 4 });
    const id = await dogIn(farmId, 1, "Biscuit", 3);
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id }))).toEqual({
      error: { code: "too_tired", message: "You need 5 energy to set off on a dog adventure." },
    });
    expect((await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: "nope" })).status).toBe(404);
    for (const bad of [{}, { dogId: id, all: true }, { all: "yes" }]) expect((await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, bad)).status).toBe(400);
    await env.DB.prepare("update characters set energy = 50 where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id })).status).toBe(200);
  });

  it("two sends at once: one adventure, one charge", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ beds: 1 });
    const id = await dogIn(farmId, 1);
    const results = await Promise.all([1, 2].map(() => call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await energyOf(farmId)).toBe(95);
    expect((await env.DB.prepare("select xp from skills where farm_id = ? and skill = 'ranching'").bind(farmId).first<{ xp: number }>())!.xp).toBe(1);
  });

  it("no character: 404; deleting the character removes the dogs", async () => {
    const app = createApp(() => NOW, picks(0));
    const bare = await signedInFarm();
    for (const [method, path, b] of [["GET", "/api/v1/me/dogs"], ["POST", "/api/v1/me/dogs/beds", { bed: 1 }], ["POST", "/api/v1/me/dogs", { coat: "blenheim" }], ["POST", "/api/v1/me/dogs/names", { dogId: "x", name: "Rex" }], ["POST", "/api/v1/me/dogs/adventures", { all: true }], ["POST", "/api/v1/me/dogs/troughs", { dogId: "x" }]] as const) {
      expect((await call(app, method, path, bare, b)).status).toBe(404);
    }
    const { cookie, farmId } = await owner({ beds: 1 });
    await dogIn(farmId, 1);
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    expect(await env.DB.prepare("select count(*) as n from dogs where farm_id = ?").bind(farmId).first<{ n: number }>()).toEqual({ n: 0 });
  });
});

describe("DOG-9: a trough for each dog", () => {
  it("takes 1 Feed and 1 energy, fills only that dog's, and refuses a full one", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ beds: 2, items: { feed: 3 } });
    const a = await dogIn(farmId, 1, "Maple");
    await dogIn(farmId, 2, "Clover");
    const res = await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: a });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.beds.map((b: { dog: { trough: number } }) => b.dog.trough)).toEqual([1, 0]);
    expect(body.stats.energy.current).toBe(99);
    expect(await qty(farmId, "feed")).toBe(2);
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: a }))).toEqual({ error: { code: "already_full", message: "The trough is already full." } });
    expect([await qty(farmId, "feed"), await energyOf(farmId)]).toEqual([2, 99]);
  });

  it("no Feed, no energy, someone else's dog and bad input change nothing", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ beds: 1, energy: 0 });
    const id = await dogIn(farmId, 1);
    expect((await json(await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: id }))).error.code).toBe("no_feed");
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'feed', 1)").bind(farmId).run();
    expect((await json(await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: id }))).error.code).toBe("too_tired");
    const other = await owner({ items: { feed: 5 } });
    expect((await call(app, "POST", "/api/v1/me/dogs/troughs", other.cookie, { dogId: id })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, "nope")).status).toBe(400);
    expect(await qty(farmId, "feed")).toBe(1);
  });

  it("two fills at once: one Feed, one energy", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ beds: 1, items: { feed: 5 } });
    const id = await dogIn(farmId, 1);
    const results = await Promise.all([1, 2].map(() => call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: id })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect([await qty(farmId, "feed"), await energyOf(farmId)]).toEqual([4, 99]);
  });
});

describe("DOG-10: fed by sleeping", () => {
  it("a full trough feeds its dog for the new day and empties; the other dog isn't fed", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ beds: 2, items: { feed: 1 } });
    const a = await dogIn(farmId, 1, "Maple");
    await dogIn(farmId, 2, "Clover");
    await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: a });
    expect((await call(app, "POST", "/api/v1/me/sleep", cookie)).status).toBe(200);
    const { beds } = await json(await call(app, "GET", "/api/v1/me/dogs", cookie));
    expect(beds.map((b: { dog: { fed: boolean; trough: number } }) => [b.dog.fed, b.dog.trough])).toEqual([[true, 0], [false, 0]]);
  });

  it("an unfed dog can go, costs the energy, earns the XP and never finds anything", async () => {
    const app = createApp(() => NOW, picks(99));
    const { cookie, farmId } = await owner({ beds: 1, day: 5 });
    const id = await dogIn(farmId, 1);
    const body = await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id }));
    expect(body.adventures).toEqual([{ dogId: id, found: null }]);
    expect(body.stats.energy.current).toBe(95);
    expect(body.skill).toMatchObject({ skill: "ranching", xp: 1 });
  });
});

describe("TIME-8: December: a dog finds on 41 or more", () => {
  it("a d100 of 41 finds something in December, not in November", async () => {
    const { cookie, farmId } = await owner({ beds: 2 });
    const a = await dogIn(farmId, 1, "Maple");
    const b = await dogIn(farmId, 2, "Clover");
    const december = await json(await call(createApp(() => NOW, picks(40, 0)), "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: a }));
    expect(december.adventures).toEqual([{ dogId: a, found: { itemId: "oak-wood", quantity: 1 } }]);
    const november = await json(await call(createApp(() => Date.UTC(2026, 10, 20, 12), picks(40, 0)), "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: b }));
    expect(november.adventures).toEqual([{ dogId: b, found: null }]);
  });
});
