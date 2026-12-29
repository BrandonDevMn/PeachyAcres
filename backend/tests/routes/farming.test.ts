import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/farming.md (server side).

const lucky = createApp(() => NOW, picks(99)); // and every one works
const app = createApp(() => NOW, picks(0)); // docs/design/skills.md: every fruit roll misses
let farmers = 0;

async function farmer(items: Record<string, number> = { "strawberry-seeds": 5, "diamond-watering-can": 1 }, energy = 100, day = 0) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 100, ?, 1)",
  )
    .bind(farmId, `JollyRobin${100 + ++farmers}`, `jollyrobin${100 + farmers}`, NOW, energy, day)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

const field = async (cookie: string) => ((await (await call(app, "GET", "/api/v1/me/field", cookie)).json()) as { slots: { crop: string | null; wateredDays: number; wateredToday: boolean; ripe: boolean }[] }).slots;
const plant = (cookie: string, slot: number, crop?: unknown) => call(app, "POST", "/api/v1/me/field/plantings", cookie, { slot, crop });
const water = (cookie: string, slot?: number, on = app) => call(on, "POST", "/api/v1/me/field/waterings", cookie, slot === undefined ? {} : { slot });
const harvest = (cookie: string, slot: number) => call(app, "POST", "/api/v1/me/field/harvests", cookie, { slot });
const qty = async (farmId: string, itemId: string) =>
  (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first<{ quantity: number }>())?.quantity ?? 0;
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;
const setDay = (farmId: string, day: number) => env.DB.prepare("update characters set day_count = ? where farm_id = ?").bind(day, farmId).run();

describe("FARM-4: the field", () => {
  it("starts empty: 10 slots, shape pinned", async () => {
    const { cookie } = await farmer();
    const res = await call(app, "GET", "/api/v1/me/field", cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      slots: Array.from({ length: 10 }, (_, i) => ({ slot: i + 1, crop: null, wateredDays: 0, wateredToday: false, ripe: false })),
      plot: 1, // docs/design/farming.md
    });
  });

  it("no character: 404 everywhere", async () => {
    const bare = await signedInFarm();
    for (const res of [await call(app, "GET", "/api/v1/me/field", bare), await plant(bare, 1), await water(bare)]) {
      expect(res.status).toBe(404);
    }
  });
});

describe("FARM-5: planting", () => {
  it("takes one seed and plants this season's crop; shape pinned", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 2, "watering-can": 1 });
    const res = await plant(cookie, 3);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { slots: unknown[]; items: unknown };
    expect(body.slots[2]).toEqual({ slot: 3, crop: "strawberry", wateredDays: 0, wateredToday: false, ripe: false, sprouted: false, mayBear: false, fruited: false });
    expect(body.items).toEqual([{ itemId: "watering-can", quantity: 1 }, { itemId: "strawberry-seeds", quantity: 1 }]);
    expect(body).toMatchObject({ tools: [{ itemId: "watering-can", usesLeft: 1000 }] }); // SKILL-20
    expect((await plant(cookie, 4)).status).toBe(200);
    expect(await qty(farmId, "strawberry-seeds")).toBe(0);
  });

  it("costs the can's energy, once for two taps at once; with too little, too_tired and nothing planted", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 3, "diamond-watering-can": 1 }, 7);
    const both = await Promise.all([plant(cookie, 1), plant(cookie, 1)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await energyOf(farmId)).toBe(3);
    expect(await (await plant(cookie, 2)).json()).toEqual({ error: { code: "too_tired", message: "Too tired to plant." } });
    expect(await qty(farmId, "strawberry-seeds")).toBe(2);
  });

  it("refuses: taken slot, no seed, Winter, bad slot", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 1, "watering-can": 1 });
    await plant(cookie, 1);
    const taken = await plant(cookie, 1);
    expect(taken.status).toBe(409);
    expect(((await taken.json()) as { error: { code: string } }).error.code).toBe("slot_taken");
    const noSeed = await plant(cookie, 2);
    expect(await noSeed.json()).toEqual({ error: { code: "no_seed", message: "You need Strawberry seeds. Petunia sells them in Peachyville." } });
    await setDay(farmId, 95);
    expect(await (await plant(cookie, 5)).json()).toEqual({ error: { code: "out_of_season", message: "Nothing can be planted in Winter." } });
    expect((await plant(cookie, 11)).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/field/plantings", cookie, "{nope")).status).toBe(400);
  });

  it("FARM-1: plants the crop asked for; coffee only in Fall", async () => {
    const { cookie, farmId } = await farmer({ "coffee-seeds": 3, "pumpkin-seeds": 1, "peach-seeds": 1, "watering-can": 1 });
    const error = async (res: Response) => ((await res.json()) as { error: { code: string; message: string } }).error;
    expect(await error(await plant(cookie, 1, "coffee-beans"))).toEqual({ code: "out_of_season", message: "That can't be planted this season." });
    await setDay(farmId, 60);
    expect((await plant(cookie, 1, "coffee-beans")).status).toBe(200);
    expect((await field(cookie))[0]!.crop).toBe("coffee-beans");
    expect([await qty(farmId, "coffee-seeds"), await qty(farmId, "pumpkin-seeds")]).toEqual([2, 1]);
    expect(await error(await plant(cookie, 2, "peach"))).toEqual({ code: "out_of_season", message: "That can't be planted this season." });
    for (const bad of ["turnip", 3, null]) expect((await plant(cookie, 2, bad)).status).toBe(400);
    await setDay(farmId, 90);
    expect((await error(await plant(cookie, 1, "coffee-beans"))).message).toBe("Nothing can be planted in Winter.");
    expect(await qty(farmId, "coffee-seeds")).toBe(2);
  });

  it("FARM-12: not after day 26, one slot or all of them", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 2, "watering-can": 1 }, 100, 25);
    expect((await plant(cookie, 1)).status).toBe(200); // day 26
    await setDay(farmId, 26);
    const late = { error: { code: "too_late", message: "Too late to plant this season." } };
    expect(await (await plant(cookie, 2)).json()).toEqual(late);
    expect(await (await call(app, "POST", "/api/v1/me/field/all", cookie, { action: "plant" })).json()).toEqual(late);
    expect(await qty(farmId, "strawberry-seeds")).toBe(1);
  });

  it("only this season's seed works (Peach seeds in Spring don't)", async () => {
    const { cookie } = await farmer({ "peach-seeds": 3 });
    expect(((await (await plant(cookie, 1)).json()) as { error: { code: string } }).error.code).toBe("no_seed");
  });

  it("two plantings at once with one seed plant once", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 1, "watering-can": 1 });
    const results = await Promise.all([1, 2, 3, 4].map((s) => plant(cookie, s)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect((await field(cookie)).filter((s) => s.crop).length).toBe(1);
    expect(await qty(farmId, "strawberry-seeds")).toBe(0);
  });
});

describe("FARM-6: watering", () => {
  it("a Diamond can's 4 energy per slot, once a day; shape pinned", async () => {
    const { cookie, farmId } = await farmer();
    await plant(cookie, 1);
    const res = await water(cookie, 1);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { slots: unknown[]; stats: unknown; watered: number };
    expect(body.watered).toBe(1);
    expect(body.slots[0]).toEqual({ slot: 1, crop: "strawberry", wateredDays: 1, wateredToday: true, ripe: false, sprouted: false, mayBear: false, fruited: false });
    expect(body.stats).toEqual({ energy: { current: 92, max: 100 }, health: { current: 10, max: 10 } });
    expect(await (await water(cookie, 1)).json()).toEqual({ error: { code: "already_watered", message: "Already watered today." } });
    expect((await water(cookie, 2)).status).toBe(409); // empty slot
    expect(await energyOf(farmId)).toBe(92); // 4 of it planted
  });

  it("Water all waters what needs it, as far as energy goes", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 5, "diamond-watering-can": 1 }, 33);
    for (const s of [1, 2, 3, 4, 5]) await plant(cookie, s);
    const body = (await (await water(cookie)).json()) as { watered: number };
    expect(body.watered).toBe(3);
    expect(await energyOf(farmId)).toBe(1);
    expect((await field(cookie)).map((s) => s.wateredToday)).toEqual([true, true, true, false, false, false, false, false, false, false]);
    expect(await (await water(cookie)).json()).toEqual({ error: { code: "too_tired", message: "Too tired to water." } });
    expect(await (await water(cookie, 4)).json()).toEqual({ error: { code: "too_tired", message: "Too tired to water." } });
  });

  it("FARM-5, FARM-6: planting and watering need a watering can", async () => {
    const { cookie } = await farmer({ "strawberry-seeds": 1 });
    for (const res of [await plant(cookie, 1), await water(cookie, 1)]) {
      expect(await res.json()).toEqual({ error: { code: "no_watering_can", message: "You need a watering can. Petunia has one for you in Peachyville." } });
    }
  });

  it("AC-7: five waterings at once count once and take 4 energy", async () => {
    const { cookie, farmId } = await farmer();
    await plant(cookie, 1);
    const results = await Promise.all(Array.from({ length: 5 }, () => water(cookie)));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect((await field(cookie))[0]!.wateredDays).toBe(1);
    expect(await energyOf(farmId)).toBe(92);
  });

  it("bad slot is 400; Water all with nothing to water is fine", async () => {
    const { cookie } = await farmer();
    expect((await water(cookie, 0)).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/field/waterings", cookie, "{nope")).status).toBe(400);
    expect(((await (await water(cookie)).json()) as { watered: number }).watered).toBe(0);
  });
});

describe("FARM-7, FARM-8: a plant's life", () => {
  it("sprouts after 3 waterings, then from day 5 every watering may give a fruit; the plant stays", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 1, "necronium-watering-can": 1, strawberry: 2 });
    await plant(cookie, 1);
    for (let day = 0; day < 8; day++) {
      await setDay(farmId, day);
      const before = (await field(cookie))[0] as { sprouted?: boolean; mayBear?: boolean };
      expect([before.sprouted, before.mayBear]).toEqual([day >= 3, day >= 4]);
      const body = (await (await water(cookie, 1, lucky)).json()) as { fruit: unknown; items: { itemId: string; quantity: number }[]; slots: { fruited: boolean; crop: string }[] };
      expect(body.fruit).toEqual(day >= 4 ? [{ itemId: "strawberry", quantity: 1 }] : []);
      expect(body.items.find((i) => i.itemId === "strawberry")!.quantity).toBe(2 + Math.max(0, day - 3));
      expect(body.slots[0]).toMatchObject({ crop: "strawberry", fruited: day >= 4 });
    }
  });

  it("a miss gives nothing; a missed day means no roll at the next watering", async () => {
    const { cookie, farmId } = await farmer({ "watering-can": 1 }, 100, 10);
    const put = (slot: number, last: number) => env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, ?, 'strawberry', 0, 6, ?)").bind(farmId, slot, last).run();
    await put(1, 9);
    await put(2, 8);
    expect(await (await water(cookie, 1)).json()).toMatchObject({ watered: 1, fruit: [], slots: [{ fruited: false }, {}, {}, {}, {}, {}, {}, {}, {}, {}] });
    expect(await (await water(cookie, 2, lucky)).json()).toMatchObject({ watered: 1, fruit: [] });
    expect(await qty(farmId, "strawberry")).toBe(0);
    await setDay(farmId, 11);
    expect(await (await water(cookie, undefined, lucky)).json()).toMatchObject({ watered: 2, fruit: [{ itemId: "strawberry", quantity: 2 }] });
  });

  it("four waterings at once give one fruit", async () => {
    const { cookie, farmId } = await farmer({ "watering-can": 1 }, 100, 10);
    await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 2, 'strawberry', 0, 10, 9)").bind(farmId).run();
    const results = await Promise.all(Array.from({ length: 4 }, () => water(cookie, 2, lucky)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect(await qty(farmId, "strawberry")).toBe(1);
  });

  it("BE-7: an older page's harvest is refused, kindly, and changes nothing", async () => {
    const { cookie, farmId } = await farmer({ "watering-can": 1 }, 100, 10);
    await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 1, 'strawberry', 0, 10, 9)").bind(farmId).run();
    const refusal = { error: { code: "not_ripe", message: "Plants give their fruit when you water them now." } };
    expect(await (await harvest(cookie, 1)).json()).toEqual(refusal);
    expect(await (await call(app, "POST", "/api/v1/me/field/all", cookie, { action: "harvest" })).json()).toEqual(refusal);
    expect(await energyOf(farmId)).toBe(100);
  });
});

describe("FARM-9: plants die with their season", () => {
  it("the night of day 30 clears every plot, whatever was planted when, and says whose plants they were", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 2 }, 100, 28);
    await env.DB.batch([
      env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 1, 'strawberry', 20, 5, 28)").bind(farmId),
      env.DB.prepare("insert into plot_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 12, 'pumpkin', 0, 10, 28)").bind(farmId),
    ]);
    const other = await farmer({}, 100, 29);
    await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days) values (?, 1, 'strawberry', 20, 5)").bind(other.farmId).run();
    const left = async (id: string) => (await env.DB.prepare("select (select count(*) from field_slots where farm_id = ?1) + (select count(*) from plot_slots where farm_id = ?1) as n").bind(id).first<{ n: number }>())!.n;
    const night = async () => (await (await call(app, "POST", "/api/v1/me/sleep", cookie)).json()) as { date: { day: number; month: string }; plantsDone?: string };
    expect((await night()).plantsDone).toBeUndefined(); // wakes on day 30
    expect(await left(farmId)).toBe(2);
    expect(await night()).toMatchObject({ date: { day: 1, month: "soomer" }, plantsDone: "sprong" });
    expect([await left(farmId), await left(other.farmId)]).toEqual([0, 1]);
    expect(await qty(farmId, "strawberry-seeds")).toBe(2);
  });

  it("with nothing planted there's nothing to say", async () => {
    const { cookie } = await farmer({}, 100, 59);
    expect(await (await call(app, "POST", "/api/v1/me/sleep", cookie)).json()).not.toHaveProperty("plantsDone");
  });
});

describe("ACCOUNT-13: deleting the account clears the field", () => {
  it("no field rows left", async () => {
    const { cookie, farmId } = await farmer();
    await plant(cookie, 1);
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    expect((await env.DB.prepare("select count(*) as n from field_slots where farm_id = ?").bind(farmId).first<{ n: number }>())!.n).toBe(0);
  });
});
