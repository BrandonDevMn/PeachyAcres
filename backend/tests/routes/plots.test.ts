import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/farming.md (server side).

const app = createApp(() => NOW, picks(0)); // docs/design/skills.md: every fruit roll misses
let farmers = 0;

async function farmer(items: Record<string, number> = {}, day = 0) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, 100, 100, ?, 1)",
  )
    .bind(farmId, `CosyCarrot${100 + ++farmers}`, `cosycarrot${100 + farmers}`, NOW, day)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const buy = (cookie: string, plot: unknown) => call(app, "POST", "/api/v1/me/plots", cookie, { plot });
const gold = async (farmId: string) =>
  (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = 'gold'").bind(farmId).first<{ quantity: number }>())?.quantity ?? 0;
const owned = async (farmId: string) => (await env.DB.prepare("select plots from characters where farm_id = ?").bind(farmId).first<{ plots: number }>())!.plots;

describe("FARM-4: the Plots list", () => {
  it("everyone starts with Plot 1; the shape is pinned", async () => {
    const { cookie } = await farmer();
    const res = await call(app, "GET", "/api/v1/me/plots", cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ plots: [{ plot: 1, ripe: 0, thirsty: 0, growing: 0, empty: 10 }], nextPrice: 250 });
  });

  it("an existing field is Plot 1, crops and all", async () => {
    const { cookie, farmId } = await farmer({}, 5);
    await env.DB.batch([
      env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 2, 'strawberry', 0, 10, 4)").bind(farmId),
      env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 3, 'strawberry', 0, 2, 3)").bind(farmId),
    ]);
    expect((await json(await call(app, "GET", "/api/v1/me/plots", cookie))).plots).toEqual([{ plot: 1, ripe: 0, thirsty: 2, growing: 2, empty: 8 }]);
    const field = await json(await call(app, "GET", "/api/v1/me/field", cookie));
    expect(field.plot).toBe(1);
    expect(field.slots[1]).toMatchObject({ slot: 2, crop: "strawberry", mayBear: true });
  });

  it("needs a character", async () => {
    const cookie = await signedInFarm();
    expect((await call(app, "GET", "/api/v1/me/plots", cookie)).status).toBe(404);
    expect((await buy(cookie, 2)).status).toBe(404);
  });
});

describe("FARM-2: buying a plot", () => {
  it("takes the Peachies and adds the plot; the next costs double", async () => {
    const { cookie, farmId } = await farmer({ gold: 800 });
    const res = await buy(cookie, 2);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      plots: [
        { plot: 1, ripe: 0, thirsty: 0, growing: 0, empty: 10 },
        { plot: 2, ripe: 0, thirsty: 0, growing: 0, empty: 10 },
      ],
      nextPrice: 500,
      items: [{ itemId: "gold", quantity: 550 }],
    });
    expect((await buy(cookie, 3)).status).toBe(201);
    expect(await gold(farmId)).toBe(50);
    expect(await owned(farmId)).toBe(3);
    expect((await json(await call(app, "GET", "/api/v1/me/plots", cookie))).nextPrice).toBe(1000);
  });

  it("the exact price spends the last Peachies", async () => {
    const { cookie, farmId } = await farmer({ gold: 250 });
    expect((await buy(cookie, 2)).status).toBe(201);
    expect(await gold(farmId)).toBe(0);
  });

  it("without enough Peachies: 409, nothing changes", async () => {
    const { cookie, farmId } = await farmer({ gold: 249 });
    const res = await buy(cookie, 2);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "not_enough_gold", message: "You need 250 Peachies." } });
    expect(await gold(farmId)).toBe(249);
    expect(await owned(farmId)).toBe(1);
  });

  it("a plot you have is 409; skipping ahead or a bad body is 400", async () => {
    const { cookie } = await farmer({ gold: 5000 });
    expect((await buy(cookie, 1)).status).toBe(400);
    expect((await buy(cookie, 3)).status).toBe(400);
    expect((await buy(cookie, "2")).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/plots", cookie, "nope")).status).toBe(400);
    await buy(cookie, 2);
    const again = await buy(cookie, 2);
    expect(again.status).toBe(409);
    expect((await again.json()) as unknown).toEqual({ error: { code: "already_have", message: "You already have Plot 2." } });
  });

  it("two taps at once buy one plot and charge once", async () => {
    const { cookie, farmId } = await farmer({ gold: 1000 });
    const answers = await Promise.all([buy(cookie, 2), buy(cookie, 2), buy(cookie, 2)]);
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await owned(farmId)).toBe(2);
    expect(await gold(farmId)).toBe(750);
  });
});

describe("FARM-3, FARM-4: farming in a bought plot", () => {
  it("plant, water and fruit in Plot 2 leave Plot 1 alone; stored as slots 11 to 20", async () => {
    const { cookie, farmId } = await farmer({ gold: 250, "strawberry-seeds": 2, "watering-can": 1 });
    await buy(cookie, 2);
    const planted = await json(await call(app, "POST", "/api/v1/me/field/plantings", cookie, { slot: 3, plot: 2 }));
    expect(planted.plot).toBe(2);
    expect(planted.slots[2]).toMatchObject({ slot: 3, crop: "strawberry" });
    const stored = await env.DB.prepare("select slot from plot_slots where farm_id = ?").bind(farmId).all<{ slot: number }>();
    expect(stored.results.map((r) => r.slot)).toEqual([13]);
    expect((await env.DB.prepare("select count(*) as n from field_slots where farm_id = ?").bind(farmId).first<{ n: number }>())!.n).toBe(0);
    expect((await json(await call(app, "GET", "/api/v1/me/field", cookie))).slots.every((s: { crop: null }) => s.crop === null)).toBe(true);
    expect((await json(await call(app, "GET", "/api/v1/me/field?plot=2", cookie))).slots[2].crop).toBe("strawberry");

    const watered = await json(await call(app, "POST", "/api/v1/me/field/waterings", cookie, { plot: 2 }));
    expect(watered).toMatchObject({ plot: 2, watered: 1 });
    const one = await json(await call(app, "POST", "/api/v1/me/field/waterings", cookie, { slot: 3, plot: 2 }));
    expect(one).toEqual({ error: { code: "already_watered", message: "Already watered today." } });

    await env.DB.prepare("update plot_slots set watered_days = 10, last_watered_day = -1 where farm_id = ?").bind(farmId).run();
    const bore = await json(await call(createApp(() => NOW, picks(99)), "POST", "/api/v1/me/field/waterings", cookie, { slot: 3, plot: 2 }));
    expect(bore).toMatchObject({ plot: 2, fruit: [{ itemId: "strawberry", quantity: 1 }] });
    expect(bore.slots[2]).toMatchObject({ crop: "strawberry", fruited: true });
  });

  it("a plot you don't own is 404; a bad plot is 400", async () => {
    const { cookie } = await farmer({ "strawberry-seeds": 1, "watering-can": 1 });
    expect((await call(app, "GET", "/api/v1/me/field?plot=2", cookie)).status).toBe(404);
    expect((await call(app, "GET", "/api/v1/me/field?plot=x", cookie)).status).toBe(400);
    expect((await call(app, "GET", "/api/v1/me/field?plot=0", cookie)).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/field/plantings", cookie, { slot: 1, plot: 2 })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/field/plantings", cookie, { slot: 1, plot: "1" })).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/field/waterings", cookie, { plot: 2 })).status).toBe(404);
    expect((await call(app, "POST", "/api/v1/me/field/waterings", cookie, { slot: 1, plot: 1.5 })).status).toBe(400);
  });

  it("FARM-9: crops of another season keep growing in every plot", async () => {
    const { cookie, farmId } = await farmer({ gold: 250 }, 30); // Summer
    await buy(cookie, 2);
    await env.DB.prepare("insert into plot_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 15, 'strawberry', 0, 2, 3)").bind(farmId).run();
    expect((await json(await call(app, "GET", "/api/v1/me/plots", cookie))).plots[1]).toMatchObject({ plot: 2, growing: 1, thirsty: 1, empty: 9 });
    expect((await env.DB.prepare("select count(*) as n from plot_slots where farm_id = ?").bind(farmId).first<{ n: number }>())!.n).toBe(1);
  });

  it("deleting the account removes bought plots' crops", async () => {
    const { cookie, farmId } = await farmer({ gold: 250, "strawberry-seeds": 1 });
    await buy(cookie, 2);
    await call(app, "POST", "/api/v1/me/field/plantings", cookie, { slot: 1, plot: 2 });
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    expect((await env.DB.prepare("select count(*) as n from plot_slots where farm_id = ?").bind(farmId).first<{ n: number }>())!.n).toBe(0);
  });
});
