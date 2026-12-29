import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/dogs.md (server side). Dice are raw: a d100 of N is N - 1.

let owners = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function owner({ items = {} as Record<string, number>, energy = 1000, kennels = 0, day = 4 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, dog_beds, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, ?, 1)",
  )
    .bind(farmId, `Dog Owner ${++owners}`, `dog owner ${owners}`, NOW, energy, day, kennels)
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

/** One kennel's spots in an answer: names, or null. */
const names = (k: { dogs: ({ name: string } | null)[] }) => k.dogs.map((d) => d?.name ?? null);

describe("DOG-1: Walter builds kennels", () => {
  const build = (cookie: string, kennel: unknown) => call(createApp(() => NOW, picks(0)), "POST", "/api/v1/me/dogs/kennels", cookie, { kennel });

  it("50 Wood Planks, Stone and Peachies, then double; in order; short says what's missing", async () => {
    const { cookie, farmId } = await owner({ items: { "wood-planks": 150, stone: 90, gold: 120 } });
    const app = createApp(() => NOW, picks(0));
    expect(await json(await call(app, "GET", "/api/v1/me/dogs", cookie))).toEqual({ kennels: [], beds: [], nextCost: { "wood-planks": 50, stone: 50, gold: 50 } });
    expect((await build(cookie, 2)).status).toBe(400);
    const res = await build(cookie, 1);
    expect(res.status).toBe(201);
    const built = await json(res);
    expect(built.kennels).toEqual([{ kennel: 1, dogs: [null, null, null, null], trough: 0 }]);
    expect(built.beds).toEqual([1, 2, 3, 4].map((bed) => ({ bed, dog: null }))); // BE-7: for pages loaded before kennels
    expect(built.nextCost).toEqual({ "wood-planks": 100, stone: 100, gold: 100 });
    expect([await qty(farmId, "wood-planks"), await qty(farmId, "stone"), await qty(farmId, "gold")]).toEqual([100, 40, 70]);
    expect(await json(await build(cookie, 1))).toEqual({ error: { code: "already_have", message: "You already have Kennel 1." } });
    expect(await json(await build(cookie, 2))).toEqual({ error: { code: "not_enough", message: "You need 60 more Stone, 30 more Peachies." } });
    for (const bad of [undefined, 0, "1"]) expect((await build(cookie, bad)).status).toBe(400);
  });

  it("two builds at once build one", async () => {
    const { cookie, farmId } = await owner({ items: { "wood-planks": 500, stone: 500, gold: 500 } });
    const results = await Promise.all([1, 2].map(() => build(cookie, 1)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect([await qty(farmId, "wood-planks"), await qty(farmId, "stone"), await qty(farmId, "gold")]).toEqual([450, 450, 450]);
  });

  it("every bed built before is a whole kennel, and its dogs live together", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 5 });
    for (const [i, name] of ["Maple", "Clover", "Teddy", "Poppy", "Mabel"].entries()) await dogIn(farmId, i + 1, name);
    const body = await json(await call(app, "GET", "/api/v1/me/dogs", cookie));
    expect(body.kennels.map(names)).toEqual([["Maple", "Clover", "Teddy", "Poppy"], ["Mabel", null, null, null], ...Array(3).fill([null, null, null, null])]);
    expect(body.nextCost.gold).toBe(1600);
  });

  it("BE-7: a page from before kennels still builds the next one, once", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 2, items: { "wood-planks": 900, stone: 900, gold: 900 } });
    const old = (bed: unknown) => call(app, "POST", "/api/v1/me/dogs/beds", cookie, { bed });
    expect((await old(3)).status).toBe(201); // it last saw 2 beds
    expect((await old(3)).status).toBe(409);
    expect((await old(13)).status).toBe(201); // it now sees 12 spots
    expect((await old(13)).status).toBe(409);
    expect((await old(30)).status).toBe(400);
    expect((await old("1")).status).toBe(400);
    expect(await qty(farmId, "stone")).toBe(900 - 200 - 400);
  });
});

describe("DOG-2, DOG-3: Daisy sells Cavaliers", () => {
  it("200 Peachies into the first open spot, the chosen coat, a name from the list", async () => {
    const app = createApp(() => NOW, picks(3));
    const { cookie, farmId } = await owner({ items: { gold: 650 }, kennels: 1 });
    await dogIn(farmId, 1);
    const res = await call(app, "POST", "/api/v1/me/dogs", cookie, { coat: "black-tan" });
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.dog).toEqual({ id: expect.any(String), name: "Pippin", coat: "black-tan", wentToday: false, fed: false, trough: 0, bed: 2, kennel: 1 });
    expect(names(body.kennels[0])).toEqual(["Biscuit", "Pippin", null, null]);
    expect(await qty(farmId, "gold")).toBe(450);
    expect((await json(await call(app, "POST", "/api/v1/me/dogs", cookie, {}))).dog).toMatchObject({ coat: "blenheim", bed: 3 }); // Blenheim when none is named
    expect((await call(app, "POST", "/api/v1/me/dogs", cookie, {})).status).toBe(201);
    expect(await json(await call(app, "POST", "/api/v1/me/dogs", cookie, { coat: "blenheim" }))).toEqual({
      error: { code: "no_bed", message: "Every kennel is full, sugar—ask Walter to make another!" },
    });
    expect((await call(app, "POST", "/api/v1/me/dogs", cookie, { coat: "merle" })).status).toBe(400);
  });

  it("the fifth dog goes to the next kennel", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ items: { gold: 200 }, kennels: 2 });
    for (const spot of [1, 2, 3, 4]) await dogIn(farmId, spot);
    expect((await json(await call(app, "POST", "/api/v1/me/dogs", cookie, {}))).dog).toMatchObject({ kennel: 2 });
  });

  it("no kennel, no dog; not enough Peachies says the price", async () => {
    const app = createApp(() => NOW, picks(0));
    const none = await owner({ items: { gold: 500 } });
    expect((await json(await call(app, "POST", "/api/v1/me/dogs", none.cookie, { coat: "blenheim" }))).error.code).toBe("no_bed");
    const poor = await owner({ items: { gold: 199 }, kennels: 1 });
    expect(await json(await call(app, "POST", "/api/v1/me/dogs", poor.cookie, { coat: "blenheim" }))).toEqual({ error: { code: "not_enough_gold", message: "A Cavalier costs 200 Peachies." } });
  });

  it("two purchases at once for the last spot: one dog, one charge", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ items: { gold: 1000 }, kennels: 1 });
    for (const spot of [1, 2, 3]) await dogIn(farmId, spot);
    const results = await Promise.all([1, 2].map(() => call(app, "POST", "/api/v1/me/dogs", cookie, { coat: "blenheim" })));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await qty(farmId, "gold")).toBe(800);
  });

  it("rename: the rules for names; someone else's dog is not found", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 1 });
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
  it("one dog: 6 energy, a find on 61+ (here Stone), 10 Ranching XP; once a day", async () => {
    const app = createApp(() => NOW, picks(60, 1));
    const { cookie, farmId } = await owner({ kennels: 1 });
    const id = await dogIn(farmId, 1, "Waffles");
    const body = await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id }));
    expect(body.adventures).toEqual([{ dogId: id, found: { itemId: "stone", quantity: 1 } }]);
    expect(body.beds[0].dog.wentToday).toBe(true);
    expect(body.stats.energy.current).toBe(940);
    expect(body.skill).toMatchObject({ skill: "ranching", xp: 10 });
    expect(body.characterLevel).toEqual({ level: 1, leveledUp: false });
    expect(await qty(farmId, "stone")).toBe(1);
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id }))).toEqual({
      error: { code: "already_went", message: "Waffles has already had today’s adventure." },
    });
    expect(await energyOf(farmId)).toBe(940);
  });

  it("Send all: as many ready dogs as energy covers, kennel 1 first", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 4, energy: 140 });
    await dogIn(farmId, 1, "Biscuit", 4); // already went today
    const a = await dogIn(farmId, 2, "Maple");
    const b = await dogIn(farmId, 3, "Clover");
    await dogIn(farmId, 4, "Teddy");
    const body = await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { all: true }));
    expect(body.adventures).toEqual([{ dogId: a, found: null }, { dogId: b, found: null }]);
    expect(await energyOf(farmId)).toBe(20);
    expect((await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { all: true }))).error.code).toBe("too_tired");
  });

  it("refusals: tired, no dog, bad input; yesterday's adventure doesn't count", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 1, energy: 50 });
    const id = await dogIn(farmId, 1, "Biscuit", 3);
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id }))).toEqual({
      error: { code: "too_tired", message: "You need 60 energy to set off on a dog adventure." },
    });
    expect((await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: "nope" })).status).toBe(404);
    for (const bad of [{}, { dogId: id, all: true }, { all: "yes" }]) expect((await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, bad)).status).toBe(400);
    await env.DB.prepare("update characters set energy = 500 where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id })).status).toBe(200);
  });

  it("two sends at once: one adventure, one charge", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 1 });
    const id = await dogIn(farmId, 1);
    const results = await Promise.all([1, 2].map(() => call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await energyOf(farmId)).toBe(940);
    expect((await env.DB.prepare("select gained as xp from skills where farm_id = ? and skill = 'ranching'").bind(farmId).first<{ xp: number }>())!.xp).toBe(10);
  });

  it("no character: 404; deleting the character removes the dogs", async () => {
    const app = createApp(() => NOW, picks(0));
    const bare = await signedInFarm();
    for (const [method, path, b] of [["GET", "/api/v1/me/dogs"], ["POST", "/api/v1/me/dogs/kennels", { kennel: 1 }], ["POST", "/api/v1/me/dogs/beds", { bed: 1 }], ["POST", "/api/v1/me/dogs", { coat: "blenheim" }], ["POST", "/api/v1/me/dogs/names", { dogId: "x", name: "Rex" }], ["POST", "/api/v1/me/dogs/adventures", { all: true }], ["POST", "/api/v1/me/dogs/troughs", { dogId: "x" }]] as const) {
      expect((await call(app, method, path, bare, b)).status).toBe(404);
    }
    const { cookie, farmId } = await owner({ kennels: 1 });
    await dogIn(farmId, 1);
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    expect(await env.DB.prepare("select count(*) as n from dogs where farm_id = ?").bind(farmId).first<{ n: number }>()).toEqual({ n: 0 });
  });
});

describe("DOG-9: one trough for each kennel", () => {
  it("1 Feed and 10 energy fill it for every dog inside, and only that kennel's; a full one is refused", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 2, items: { feed: 3 } });
    for (const spot of [1, 2, 3, 4]) await dogIn(farmId, spot);
    const fifth = await dogIn(farmId, 5, "Mabel");
    const res = await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { kennel: 1 });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.kennels.map((k: { trough: number }) => k.trough)).toEqual([1, 0]);
    expect(body.kennels[0].dogs.map((d: { trough: number }) => d.trough)).toEqual([1, 1, 1, 1]);
    expect(body.stats.energy.current).toBe(990);
    expect(await qty(farmId, "feed")).toBe(2);
    const full = { error: { code: "already_full", message: "The trough is already full." } };
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { kennel: 1 }))).toEqual(full);
    expect([await qty(farmId, "feed"), await energyOf(farmId)]).toEqual([2, 990]);
    // BE-7: a page from before kennels names a dog; its kennel's trough is filled.
    expect((await json(await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: fifth }))).kennels[1].trough).toBe(1);
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: fifth }))).toEqual(full);
  });

  it("a kennel with no dogs, or one that isn't there, takes no Feed", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 1, items: { feed: 3 } });
    expect(await json(await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { kennel: 1 }))).toEqual({ error: { code: "no_dogs", message: "No dogs live there yet." } });
    expect((await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { kennel: 2 })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { kennel: "1" })).status).toBe(404);
    expect([await qty(farmId, "feed"), await energyOf(farmId)]).toEqual([3, 1000]);
  });

  it("no Feed, no energy, someone else's dog and bad input change nothing", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 1, energy: 0 });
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
    const { cookie, farmId } = await owner({ kennels: 1, items: { feed: 5 } });
    const id = await dogIn(farmId, 1);
    const results = await Promise.all([1, 2].map(() => call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { dogId: id })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect([await qty(farmId, "feed"), await energyOf(farmId)]).toEqual([4, 990]);
  });
});

describe("DOG-10: fed by sleeping", () => {
  it("a full trough feeds every dog in its kennel for the new day, and empties; other kennels aren't fed", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await owner({ kennels: 2, items: { feed: 1, gold: 200 } });
    for (const spot of [1, 2, 5]) await dogIn(farmId, spot);
    await call(app, "POST", "/api/v1/me/dogs/troughs", cookie, { kennel: 1 });
    await call(app, "POST", "/api/v1/me/dogs", cookie, {}); // moves in after the trough was filled, and eats too
    expect((await call(app, "POST", "/api/v1/me/sleep", cookie)).status).toBe(200);
    const { kennels } = await json(await call(app, "GET", "/api/v1/me/dogs", cookie));
    expect(kennels.map((k: { dogs: ({ fed: boolean } | null)[] }) => k.dogs.map((d) => d?.fed ?? null))).toEqual([[true, true, true, null], [false, null, null, null]]);
    expect(kennels.map((k: { trough: number }) => k.trough)).toEqual([0, 0]);
  });

  it("one player's full trough never feeds another's dogs", async () => {
    const app = createApp(() => NOW, picks(0));
    const a = await owner({ kennels: 1, items: { feed: 1 } });
    await dogIn(a.farmId, 1);
    const b = await owner({ kennels: 1 });
    await dogIn(b.farmId, 1);
    await call(app, "POST", "/api/v1/me/dogs/troughs", a.cookie, { kennel: 1 });
    await call(app, "POST", "/api/v1/me/sleep", b.cookie);
    expect((await json(await call(app, "GET", "/api/v1/me/dogs", b.cookie))).kennels[0].dogs[0].fed).toBe(false);
    expect((await json(await call(app, "GET", "/api/v1/me/dogs", a.cookie))).kennels[0].trough).toBe(1);
  });

  it("an unfed dog can go, costs the energy, earns the XP and never finds anything", async () => {
    const app = createApp(() => NOW, picks(99));
    const { cookie, farmId } = await owner({ kennels: 1, day: 5 });
    const id = await dogIn(farmId, 1);
    const body = await json(await call(app, "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: id }));
    expect(body.adventures).toEqual([{ dogId: id, found: null }]);
    expect(body.stats.energy.current).toBe(940);
    expect(body.skill).toMatchObject({ skill: "ranching", xp: 10 });
  });
});

describe("TIME-8: December: a dog finds on 51 or more", () => {
  it("a d100 of 51 finds something in December, not in November", async () => {
    const { cookie, farmId } = await owner({ kennels: 2 });
    const a = await dogIn(farmId, 1, "Maple");
    const b = await dogIn(farmId, 2, "Clover");
    const december = await json(await call(createApp(() => NOW, picks(50, 0)), "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: a }));
    expect(december.adventures).toEqual([{ dogId: a, found: { itemId: "oak-wood", quantity: 1 } }]);
    const november = await json(await call(createApp(() => Date.UTC(2026, 10, 20, 12), picks(50, 0)), "POST", "/api/v1/me/dogs/adventures", cookie, { dogId: b }));
    expect(november.adventures).toEqual([{ dogId: b, found: null }]);
  });
});
