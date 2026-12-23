import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";
import { type ToolKind, toolsOf } from "../../src/shared/tools";

// Covers docs/design/town.md (server side).

/** TOWN-7: a tool's Stone to Diamond tiers as a shop lists them (tool-bonuses.test.ts pins the prices). */
const better = (kind: ToolKind) => toolsOf(kind).filter((t) => t.price).map(({ itemId, price }) => ({ itemId, price }));

const app = createApp(() => NOW);
let buyers = 0;

async function buyer(items: Record<string, number>, day = 0) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, day_count) values (?, ?, ?, 'fox', ?, ?)")
    .bind(farmId, `TidyTulip${200 + ++buyers}`, `tidytulip${200 + buyers}`, NOW, day)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

async function backpack(farmId: string) {
  const rows = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? order by item_id").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(rows.results.map((r) => [r.item_id, r.quantity]));
}

const buy = (cookie: string, body: unknown) => call(app, "POST", "/api/v1/me/petunia/purchases", cookie, body);

describe("TOWN-2, TOWN-5: what Petunia sells", () => {
  it.each([
    [0, [{ itemId: "watering-can", price: 0 }, ...better("watering-can"), { itemId: "strawberry-seeds", price: 10 }, { itemId: "coffee-seeds", price: 10 }, { itemId: "thistle-seeds", price: 10 }]],
    [30, [{ itemId: "watering-can", price: 0 }, ...better("watering-can"), { itemId: "peach-seeds", price: 10 }, { itemId: "coffee-seeds", price: 10 }, { itemId: "thistle-seeds", price: 10 }]],
    [60, [{ itemId: "watering-can", price: 0 }, ...better("watering-can"), { itemId: "pumpkin-seeds", price: 10 }, { itemId: "coffee-seeds", price: 10 }, { itemId: "thistle-seeds", price: 10 }]],
    [90, [{ itemId: "watering-can", price: 0 }, ...better("watering-can")]],
  ])("on day %s; she buys crops for 40", async (day, stock) => {
    const { cookie } = await buyer({}, day);
    expect(await (await call(app, "GET", "/api/v1/me/petunia", cookie)).json()).toEqual({
      prices: [
        { itemId: "strawberry", price: 40 },
        { itemId: "peach", price: 40 },
        { itemId: "pumpkin", price: 40 },
        { itemId: "coffee-beans", price: 40 },
        { itemId: "thistle", price: 40 },
      ],
      stock,
    });
  });

  it("the free starter Watering can, once", async () => {
    const { cookie, farmId } = await buyer({ gold: 5 });
    expect((await buy(cookie, { itemId: "watering-can" })).status).toBe(200);
    expect((await buy(cookie, { itemId: "watering-can" })).status).toBe(409);
    expect((await buy(cookie, { itemId: "watering-can", quantity: 2 })).status).toBe(400);
    expect(await backpack(farmId)).toEqual({ gold: 5, "watering-can": 1 });
  });

  it("out-of-season seeds aren't for sale", async () => {
    const { cookie } = await buyer({ gold: 100 });
    const res = await buy(cookie, { itemId: "peach-seeds" });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("not_for_sale");
  });
});

describe("TOWN-5: paying for seeds", () => {
  it("Buy 1 takes 10 Peachies; Buy 5 takes 50; shape pinned", async () => {
    const { cookie, farmId } = await buyer({ gold: 70 });
    const res = await buy(cookie, { itemId: "strawberry-seeds" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: unknown };
    expect(body).toEqual({ itemId: "strawberry-seeds", quantity: 1, goldSpent: 10, items: body.items });
    expect(((await (await buy(cookie, { itemId: "strawberry-seeds", quantity: 5 })).json()) as { goldSpent: number }).goldSpent).toBe(50);
    expect(await backpack(farmId)).toEqual({ gold: 10, "strawberry-seeds": 6 });
  });

  it("spending the last Peachies removes the Peachies row; not enough Peachies changes nothing", async () => {
    const { cookie, farmId } = await buyer({ gold: 10 });
    expect((await buy(cookie, { itemId: "strawberry-seeds" })).status).toBe(200);
    expect(await backpack(farmId)).toEqual({ "strawberry-seeds": 1 });
    const res = await buy(cookie, { itemId: "strawberry-seeds" });
    expect(await res.json()).toEqual({ error: { code: "not_enough_gold", message: "Not enough Peachies." } });
    expect(await backpack(farmId)).toEqual({ "strawberry-seeds": 1 });
  });

  it("parallel buys never go below 0 Peachies", async () => {
    const { cookie, farmId } = await buyer({ gold: 25 });
    const results = await Promise.all(Array.from({ length: 5 }, () => buy(cookie, { itemId: "strawberry-seeds" })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 409, 409, 409]);
    expect(await backpack(farmId)).toEqual({ gold: 5, "strawberry-seeds": 2 });
  });

  it("bad quantities are 400", async () => {
    const { cookie } = await buyer({ gold: 100 });
    for (const quantity of [0, 100, 2.5, "3"]) expect((await buy(cookie, { itemId: "strawberry-seeds", quantity })).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/petunia/purchases", cookie, "{nope")).status).toBe(400);
  });
});

describe("TOWN-3: selling crops", () => {
  it("40 Peachies each", async () => {
    const { cookie, farmId } = await buyer({ strawberry: 3 });
    const res = await call(app, "POST", "/api/v1/me/petunia/sales", cookie, { itemId: "strawberry", quantity: 3 });
    expect(((await res.json()) as { goldEarned: number }).goldEarned).toBe(120);
    expect(await backpack(farmId)).toEqual({ gold: 120 });
    const seeds = await call(app, "POST", "/api/v1/me/petunia/sales", cookie, { itemId: "strawberry-seeds", quantity: 1 });
    expect(await seeds.json()).toEqual({ error: { code: "not_for_sale", message: "Petunia doesn't buy that." } });
  });
});
