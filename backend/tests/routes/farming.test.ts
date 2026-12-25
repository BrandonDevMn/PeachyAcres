import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/farming.md (server side).

const app = createApp(() => NOW, picks(0)); // docs/design/skills.md: every harvest roll misses (1 crop)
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
const water = (cookie: string, slot?: number) => call(app, "POST", "/api/v1/me/field/waterings", cookie, slot === undefined ? {} : { slot });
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
    for (const res of [await call(app, "GET", "/api/v1/me/field", bare), await plant(bare, 1), await water(bare), await harvest(bare, 1)]) {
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
    expect(body.slots[2]).toEqual({ slot: 3, crop: "strawberry", wateredDays: 0, wateredToday: false, ripe: false });
    expect(body.items).toEqual([{ itemId: "watering-can", quantity: 1 }, { itemId: "strawberry-seeds", quantity: 1 }]);
    expect(body).toMatchObject({ tools: [{ itemId: "watering-can", usesLeft: 999 }] }); // SKILL-11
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
    expect(await (await plant(cookie, 5)).json()).toEqual({ error: { code: "out_of_season", message: "Nothing new can be planted in Winter." } });
    expect((await plant(cookie, 11)).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/field/plantings", cookie, "{nope")).status).toBe(400);
  });

  it("FARM-1: plants the crop asked for; coffee in any season but Winter", async () => {
    const { cookie, farmId } = await farmer({ "coffee-seeds": 3, "strawberry-seeds": 1, "peach-seeds": 1, "watering-can": 1 });
    const error = async (res: Response) => ((await res.json()) as { error: { code: string; message: string } }).error;
    expect((await plant(cookie, 1, "coffee-beans")).status).toBe(200);
    expect((await field(cookie))[0]!.crop).toBe("coffee-beans");
    expect([await qty(farmId, "coffee-seeds"), await qty(farmId, "strawberry-seeds")]).toEqual([2, 1]);
    expect(await error(await plant(cookie, 2, "peach"))).toEqual({ code: "out_of_season", message: "That can't be planted this season." });
    for (const bad of ["turnip", 3, null]) expect((await plant(cookie, 2, bad)).status).toBe(400);
    await setDay(farmId, 60);
    expect((await field(cookie))[0]!.crop).toBe("coffee-beans"); // FARM-9: Spring's coffee is still there
    expect((await plant(cookie, 2, "coffee-beans")).status).toBe(200);
    await setDay(farmId, 90);
    expect((await error(await plant(cookie, 1, "coffee-beans"))).message).toBe("Nothing new can be planted in Winter.");
    expect(await qty(farmId, "coffee-seeds")).toBe(1);
  });

  it("FARM-9: a Fall crop is watered, ripens and is harvested in Winter; its slot can't be planted again", async () => {
    const { cookie, farmId } = await farmer({ "pumpkin-seeds": 2, "watering-can": 1 });
    await setDay(farmId, 89); // Fall 30
    expect((await plant(cookie, 1, "pumpkin")).status).toBe(200);
    for (let day = 90; day < 100; day++) {
      await setDay(farmId, day);
      expect((await call(app, "POST", "/api/v1/me/field/waterings", cookie, { slot: 1 })).status).toBe(200);
    }
    await setDay(farmId, 100);
    expect((await field(cookie))[0]).toMatchObject({ crop: "pumpkin", ripe: true });
    expect((await call(app, "POST", "/api/v1/me/field/harvests", cookie, { slot: 1 })).status).toBe(200);
    expect((await plant(cookie, 1, "pumpkin")).status).toBe(409);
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
    expect(body.slots[0]).toEqual({ slot: 1, crop: "strawberry", wateredDays: 1, wateredToday: true, ripe: false });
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

describe("FARM-7, FARM-8: ripening and harvesting", () => {
  it("10 watered days, then the next morning it can be harvested", async () => {
    const { cookie, farmId } = await farmer({ "strawberry-seeds": 1, "diamond-watering-can": 1, strawberry: 2 });
    await plant(cookie, 1);
    for (let day = 0; day < 10; day++) {
      await setDay(farmId, day);
      expect((await water(cookie, 1)).status).toBe(200);
      if (day < 9) expect(await (await harvest(cookie, 1)).json()).toEqual({ error: { code: "not_ripe", message: "Not ripe yet." } });
    }
    expect((await field(cookie))[0]!.ripe).toBe(false); // the 10th day isn't over yet
    await setDay(farmId, 10);
    expect((await field(cookie))[0]!.ripe).toBe(true);
    const res = await harvest(cookie, 1);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { slots: { crop: string | null }[]; harvested: unknown };
    expect(body.harvested).toEqual({ itemId: "strawberry", quantity: 1 });
    expect(body.slots[0]!.crop).toBeNull();
    expect(await qty(farmId, "strawberry")).toBe(3);
    expect((await harvest(cookie, 1)).status).toBe(409);
    expect((await harvest(cookie, 12)).status).toBe(400);
  });

  it("two harvests at once give one crop", async () => {
    const { cookie, farmId } = await farmer({ "watering-can": 1 });
    await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 2, 'strawberry', 0, 10, 9)").bind(farmId).run();
    await setDay(farmId, 10);
    const results = await Promise.all(Array.from({ length: 4 }, () => harvest(cookie, 2)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect(await qty(farmId, "strawberry")).toBe(1);
  });
});

describe("FARM-9: seasons", () => {
  it("on the first day of Summer the unripe strawberries keep growing; ripe ones stay", async () => {
    const { cookie, farmId } = await farmer({});
    await env.DB.batch([
      env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 1, 'strawberry', 20, 5, 28)").bind(farmId),
      env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 2, 'strawberry', 0, 10, 29)").bind(farmId),
    ]);
    await setDay(farmId, 30);
    const slots = await field(cookie);
    expect(slots[0]).toMatchObject({ crop: "strawberry", wateredDays: 5, ripe: false });
    expect(slots[1]).toMatchObject({ crop: "strawberry", ripe: true });
    expect((await env.DB.prepare("select count(*) as n from field_slots where farm_id = ?").bind(farmId).first<{ n: number }>())!.n).toBe(2);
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
