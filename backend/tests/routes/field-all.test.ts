import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers FARM-10 in docs/design/farming.md: one request for every plot, all of it or none of it.

const app = createApp(() => NOW, picks(0)); // every harvest roll misses (1 crop)
let farmers = 0;

async function farmer({ items = {} as Record<string, number>, energy = 100, day = 5, plots = 2 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  farmers++;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, plots, energy_x10) values (?, ?, ?, 'fox', ?, ?, 100, ?, ?, 1)",
  )
    .bind(farmId, `BusyBadger${100 + farmers}`, `busybadger${100 + farmers}`, NOW, energy, day, plots)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

/** Puts a crop in stored slots (11 and up are Plot 2). */
async function grow(farmId: string, slots: number[], wateredDays: number, lastWateredDay: number | null, crop = "strawberry") {
  for (const slot of slots) {
    await env.DB.prepare(`insert into ${slot > 10 ? "plot_slots" : "field_slots"} (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, ?, ?, 0, ?, ?)`)
      .bind(farmId, slot, crop, wateredDays, lastWateredDay)
      .run();
  }
}

type Answer = { error?: { code: string }; plots: { plot: number; ripe: number; thirsty: number; growing: number; empty: number; slots: { crop: string | null }[] }[]; items: { itemId: string; quantity: number }[]; stats: { energy: { current: number } }; slots: number; crops: number; skill?: { xp: number } };
const all = (cookie: string, action: unknown, on = app) => call(on, "POST", "/api/v1/me/field/all", cookie, { action });
const body = async (res: Response) => (await res.json()) as Answer;
const qty = async (farmId: string, itemId: string) =>
  (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = ?").bind(farmId, itemId).first<{ quantity: number }>())?.quantity ?? 0;
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;
const xpOf = async (farmId: string) => (await env.DB.prepare("select gained as xp from skills where farm_id = ? and skill = 'farming'").bind(farmId).first<{ xp: number }>())?.xp ?? 0;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe("FARM-10: Harvest all", () => {
  it("harvests every ripe slot in every plot and leaves the rest", async () => {
    const { cookie, farmId } = await farmer({ items: { strawberry: 3, "watering-can": 1 } });
    await grow(farmId, [1, 2, 11, 12], 10, 4);
    await grow(farmId, [3], 2, 4);
    const res = await all(cookie, "harvest");
    expect(res.status).toBe(200);
    const b = await body(res);
    expect(b).toMatchObject({ slots: 4, crops: 4, items: [{ itemId: "watering-can" }, { itemId: "strawberry", quantity: 7 }], tools: [{ usesLeft: 996 }] });
    expect(b.plots.map(({ slots, ...counts }) => ({ ...counts, n: slots.length }))).toEqual([
      { plot: 1, ripe: 0, thirsty: 1, growing: 1, empty: 9, n: 10 },
      { plot: 2, ripe: 0, thirsty: 0, growing: 0, empty: 10, n: 10 },
    ]);
    expect(await energyOf(farmId)).toBe(76); // FARM-11: 6 each
    expect(await xpOf(farmId)).toBe(0); // the same as harvesting one by one
  });

  it("each slot makes its own abundant roll; different crops are kept apart", async () => {
    const { cookie, farmId } = await farmer({ day: 35, items: { "watering-can": 1 } });
    await grow(farmId, [1], 10, 4);
    await grow(farmId, [2, 11], 10, 34, "pumpkin");
    // Slot by slot: abundant with a d3 of 3 (2 crops), a miss, a miss.
    const lucky = createApp(() => NOW, picks(99, 2, 0, 0));
    expect(await body(await all(cookie, "harvest", lucky))).toMatchObject({ slots: 3, crops: 4 });
    expect([await qty(farmId, "strawberry"), await qty(farmId, "pumpkin")]).toEqual([2, 2]);
  });

  it("three taps at once harvest once", async () => {
    const { cookie, farmId } = await farmer({ items: { "necronium-watering-can": 1 } });
    await grow(farmId, range(1, 20), 10, 4);
    const answers = await Promise.all([1, 2, 3].map(() => all(cookie, "harvest")));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await qty(farmId, "strawberry")).toBe(20);
  });

  it("SKILL-14: as many as energy and the can cover, Plot 1 first; none is too tired", async () => {
    const { cookie, farmId } = await farmer({ items: { "watering-can": 1 }, energy: 18 });
    await grow(farmId, [1, 2, 11, 12], 10, 4);
    expect(await body(await all(cookie, "harvest"))).toMatchObject({ slots: 3, stats: { energy: { current: 0 } } });
    expect((await body(await all(cookie, "harvest"))).error?.code).toBe("too_tired");
    expect((await body(await all((await farmer()).cookie, "harvest"))).error?.code).toBe("not_ripe");
  });

  it("FARM-8: no Watering can, no harvest", async () => {
    const { cookie, farmId } = await farmer();
    await grow(farmId, [1], 10, 4);
    expect((await body(await all(cookie, "harvest"))).error?.code).toBe("no_watering_can");
  });

  it("nothing ripe is refused", async () => {
    const { cookie } = await farmer();
    expect((await body(await all(cookie, "harvest"))).error?.code).toBe("not_ripe");
  });
});

describe("FARM-5, FARM-10: Plant all's energy", () => {
  it("6 a seed with a Wooden can, as many as energy covers, Plot 1 first; none is too tired", async () => {
    const { cookie, farmId } = await farmer({ items: { "strawberry-seeds": 20, "watering-can": 1 }, energy: 72 });
    const b = await body(await all(cookie, "plant"));
    expect(b).toMatchObject({ slots: 12, stats: { energy: { current: 0 } } });
    expect(b.plots.map((p) => p.empty)).toEqual([0, 8]);
    expect(await qty(farmId, "strawberry-seeds")).toBe(8);
    expect((await body(await all(cookie, "plant"))).error?.code).toBe("too_tired");
  });
});

describe("FARM-10: Water all", () => {
  it("waters every thirsty crop, 4 energy and 1 Farming XP each", async () => {
    const { cookie, farmId } = await farmer({ items: { "diamond-watering-can": 1 }, energy: 48 });
    await grow(farmId, [...range(1, 9), 11, 12, 13], 2, 4);
    await grow(farmId, [10], 3, 5); // watered today
    const b = await body(await all(cookie, "water"));
    expect(b).toMatchObject({ slots: 12, stats: { energy: { current: 0 } } });
    expect(b.plots.every((p) => p.thirsty === 0)).toBe(true);
    expect(await xpOf(farmId)).toBe(12);
    expect(b.skill).toBeDefined();
    const days = await env.DB.prepare("select watered_days as d from field_slots where farm_id = ?1 union all select watered_days from plot_slots where farm_id = ?1").bind(farmId).all<{ d: number }>();
    expect(days.results.every((r) => r.d === 3)).toBe(true);
  });

  it("one crop's energy short waters as many as it can, Plot 1 first", async () => {
    const { cookie, farmId } = await farmer({ items: { "diamond-watering-can": 1 }, energy: 11 });
    await grow(farmId, [11, 1, 2], 2, 4);
    const b = await body(await all(cookie, "water"));
    expect(b).toMatchObject({ slots: 2, stats: { energy: { current: 3 } } });
    expect(b.plots.map((p) => p.thirsty)).toEqual([0, 1]);
    expect(await xpOf(farmId)).toBe(2);
  });

  it("not enough for one crop waters nothing", async () => {
    const { cookie, farmId } = await farmer({ items: { "gold-watering-can": 1 }, energy: 4 });
    await grow(farmId, [1, 2, 11], 2, 4);
    const res = await all(cookie, "water");
    expect(res.status).toBe(409);
    expect((await body(res)).error?.code).toBe("too_tired");
    expect([await energyOf(farmId), await xpOf(farmId)]).toEqual([4, 0]);
  });

  it("taps at once take the energy and the XP once", async () => {
    const { cookie, farmId } = await farmer({ items: { "diamond-watering-can": 1 } });
    await grow(farmId, [1, 2, 11], 2, 4);
    const answers = await Promise.all([1, 2, 3].map(() => all(cookie, "water")));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect([await energyOf(farmId), await xpOf(farmId)]).toEqual([88, 3]);
  });

  it("needs a watering can, and something thirsty", async () => {
    const without = await farmer();
    await grow(without.farmId, [1], 2, 4);
    expect((await body(await all(without.cookie, "water"))).error?.code).toBe("no_watering_can");
    const { cookie } = await farmer({ items: { "diamond-watering-can": 1 } });
    expect((await body(await all(cookie, "water"))).error?.code).toBe("already_watered");
  });
});

describe("FARM-10: Plant all", () => {
  it("fills Plot 1, then Plot 2, and stops at the seeds", async () => {
    const { cookie, farmId } = await farmer({ items: { "strawberry-seeds": 11, "necronium-watering-can": 1 } });
    await grow(farmId, [2], 2, 5);
    const b = await body(await all(cookie, "plant"));
    expect(b.slots).toBe(11);
    expect(b.items.map((i) => i.itemId)).toEqual(["necronium-watering-can"]);
    expect(b.plots[0]!.empty).toBe(0);
    expect(b.plots[1]!.slots.map((s) => s.crop)).toEqual(["strawberry", "strawberry", ...Array(8).fill(null)]);
  });

  it("keeps the seeds it doesn't need", async () => {
    const { cookie, farmId } = await farmer({ items: { "strawberry-seeds": 15, "necronium-watering-can": 1 }, plots: 1 });
    expect((await body(await all(cookie, "plant"))).slots).toBe(10);
    expect(await qty(farmId, "strawberry-seeds")).toBe(5);
  });

  it("taps at once use each seed once", async () => {
    const { cookie, farmId } = await farmer({ items: { "strawberry-seeds": 20, "necronium-watering-can": 1 }, plots: 1 });
    const answers = await Promise.all([1, 2, 3].map(() => all(cookie, "plant")));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await qty(farmId, "strawberry-seeds")).toBe(10);
  });

  it("refuses in Winter, with no empty slot, with no seeds, and with no can", async () => {
    const winter = await farmer({ items: { "strawberry-seeds": 1 }, day: 95 });
    expect((await body(await all(winter.cookie, "plant"))).error?.code).toBe("out_of_season");
    const full = await farmer({ items: { "strawberry-seeds": 1 }, plots: 1 });
    await grow(full.farmId, range(1, 10), 2, 4);
    expect((await body(await all(full.cookie, "plant"))).error?.code).toBe("slot_taken");
    const bare = await farmer();
    expect((await body(await all(bare.cookie, "plant"))).error?.code).toBe("no_seed");
    const canless = await farmer({ items: { "strawberry-seeds": 1 } });
    expect((await body(await all(canless.cookie, "plant"))).error?.code).toBe("no_watering_can");
  });
});

describe("FARM-10: bad requests", () => {
  it("an unknown action or body is 400; no character is 404", async () => {
    const { cookie } = await farmer();
    expect((await all(cookie, "dance")).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/field/all", cookie, "{nope")).status).toBe(400);
    expect((await all(await signedInFarm(), "water")).status).toBe(404);
  });
});

describe("FARM-10: Plant all with the crop asked for", () => {
  const plantAll = (cookie: string, crop?: unknown) => call(app, "POST", "/api/v1/me/field/all", cookie, { action: "plant", crop });

  it("plants only that one, and harvests coffee as Coffee Beans", async () => {
    const { cookie, farmId } = await farmer({ items: { "coffee-seeds": 12, "strawberry-seeds": 5, "necronium-watering-can": 1 } });
    const b = await body(await plantAll(cookie, "coffee-beans"));
    expect(b.slots).toBe(12);
    expect(b.plots.flatMap((p) => p.slots).filter((s) => s.crop === "coffee-beans")).toHaveLength(12);
    expect([await qty(farmId, "coffee-seeds"), await qty(farmId, "strawberry-seeds")]).toEqual([0, 5]);
    await env.DB.prepare("update field_slots set watered_days = 10, last_watered_day = 4 where farm_id = ?").bind(farmId).run();
    expect(await body(await all(cookie, "harvest"))).toMatchObject({ crops: 10 });
    expect(await qty(farmId, "coffee-beans")).toBe(10);
  });

  it("older pages name none: the season's own. Refusals: not a crop, not this season", async () => {
    const { cookie } = await farmer({ items: { "coffee-seeds": 1, "strawberry-seeds": 1, "watering-can": 1 } });
    expect((await plantAll(cookie, "turnip")).status).toBe(400);
    expect((await body(await plantAll(cookie, "pumpkin"))).error?.code).toBe("out_of_season");
    expect((await body(await plantAll(cookie))).plots[0]!.slots[0]!.crop).toBe("strawberry");
  });
});
