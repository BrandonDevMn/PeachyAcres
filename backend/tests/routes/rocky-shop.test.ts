import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/town.md (server side). Same machinery as Gill's.

const app = createApp(() => NOW, () => 0);
const SALES = "/api/v1/me/rocky/sales";

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

/** A signed-in farm whose backpack holds exactly these. */
async function seller(items: Record<string, number>): Promise<{ cookie: string; farmId: string }> {
  const cookie = await signedInFarm();
  const farmId = await farmIdOf(cookie);
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

async function backpack(farmId: string) {
  const rows = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? order by item_id").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(rows.results.map((r) => [r.item_id, r.quantity]));
}

describe("TOWN-2: Rocky's prices", () => {
  it("answers his prices", async () => {
    const res = await call(app, "GET", "/api/v1/me/rocky", await signedInFarm());
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      // TOWN-10\'s are in game/selling.test.ts.
      prices: expect.arrayContaining([
        { itemId: "stone", price: 2 },
        { itemId: "coal", price: 5 },
        { itemId: "copper-ore", price: 8 },
        { itemId: "iron-ore", price: 10 },
        { itemId: "gold-ore", price: 25 },
        { itemId: "uncut-diamond", price: 25 },
        { itemId: "darksteel-ore", price: 38 },
        { itemId: "mythreal-ore", price: 50 },
        { itemId: "adamantine-ore", price: 75 },
        { itemId: "necronium-ore", price: 100 },
        { itemId: "uncut-bloomstone", price: 50 },
        { itemId: "uncut-sunburst-ruby", price: 50 },
        { itemId: "uncut-amberleaf", price: 50 },
        { itemId: "uncut-frost-sapphire", price: 50 },
      ]),
      stock: [
      { itemId: "pickaxe", price: 0 },
      { itemId: "iron-pickaxe", price: 1000 },
    ], // docs/design/town.md
    });
    expect((await call(app, "GET", "/api/v1/me/rocky")).status).toBe(401);
  });
});

describe("TOWN-3: selling", () => {
  it("sell 1: one fish out, its price in", async () => {
    const { cookie, farmId } = await seller({ gold: 10, stone: 3 });
    const res = await call(app, "POST", SALES, cookie, { itemId: "stone", quantity: 1 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      itemId: "stone",
      quantity: 1,
      goldEarned: 2,
      items: [
        { itemId: "gold", quantity: 12 },
        { itemId: "stone", quantity: 2 },
      ],
    });
    expect(await backpack(farmId)).toEqual({ gold: 12, stone: 2 });
  });

  it("sell all: the row goes, and Peachies appears even if there was none", async () => {
    const { cookie, farmId } = await seller({ "uncut-frost-sapphire": 2, pickaxe: 1 });
    const res = await call(app, "POST", SALES, cookie, { itemId: "uncut-frost-sapphire", quantity: 2 });
    expect(((await res.json()) as { goldEarned: number }).goldEarned).toBe(100);
    expect(await backpack(farmId)).toEqual({ gold: 100, pickaxe: 1 });
  });
});

describe("TOWN-3: what can't be sold", () => {
  it.each([
    [{ itemId: "trout", quantity: 1 }, 400, "not_for_sale"],
    [{ itemId: "pickaxe", quantity: 1 }, 400, "not_for_sale"],
    [{ itemId: "stone", quantity: 0 }, 400, "bad_request"],
    [{ itemId: "stone", quantity: 4 }, 409, "not_enough"],
    [{ itemId: "uncut-amberleaf", quantity: 1 }, 409, "not_enough"],
    [{ itemId: "feed", quantity: 1 }, 400, "not_for_sale"],
  ])("%o → %s %s, nothing changes", async (sale, status, code) => {
    const { cookie, farmId } = await seller({ gold: 10, stone: 3, trout: 3 });
    const res = await call(app, "POST", SALES, cookie, sale);
    expect(res.status).toBe(status);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(code);
    expect(await backpack(farmId)).toEqual({ gold: 10, stone: 3, trout: 3 });
  });

  it("not JSON is 400", async () => {
    const { cookie } = await seller({});
    expect((await call(app, "POST", SALES, cookie, "{nope")).status).toBe(400);
  });
});

describe("TOWN-3: two sales at once never oversell", () => {
  it("five 'sell 2' at once with 5 stone: two succeed", async () => {
    const { cookie, farmId } = await seller({ stone: 5 });
    const results = await Promise.all(Array.from({ length: 5 }, () => call(app, "POST", SALES, cookie, { itemId: "stone", quantity: 2 })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 409, 409, 409]);
    expect(await backpack(farmId)).toEqual({ gold: 8, stone: 1 });
  });
});
