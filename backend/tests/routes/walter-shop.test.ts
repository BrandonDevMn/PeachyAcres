import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/town.md (server side). Same machinery as Rocky's.

const app = createApp(() => NOW, () => 0);
const SALES = "/api/v1/me/walter/sales";
const PURCHASES = "/api/v1/me/walter/purchases";

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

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

describe("TOWN-2: Walter's prices", () => {
  it("Oak Wood 2, the four discoveries 50, and the free Axe", async () => {
    const res = await call(app, "GET", "/api/v1/me/walter", await signedInFarm());
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      prices: [
        { itemId: "oak-wood", price: 2 },
        { itemId: "fairy-truffle", price: 50 },
        { itemId: "golden-honeycomb", price: 50 },
        { itemId: "royal-acorn", price: 50 },
        { itemId: "frostcap-mushroom", price: 50 },
      ],
      stock: [
      { itemId: "axe", price: 0 },
      { itemId: "stone-axe", price: 100 },
      { itemId: "iron-axe", price: 250 },
      { itemId: "gold-axe", price: 500 },
      { itemId: "diamond-axe", price: 1000 },
    ],
    });
    expect((await call(app, "GET", "/api/v1/me/walter")).status).toBe(401);
  });
});

describe("TOWN-3: selling", () => {
  it("wood out and Peachies in, together", async () => {
    const { cookie, farmId } = await seller({ gold: 10, "oak-wood": 5, "royal-acorn": 1 });
    const res = await call(app, "POST", SALES, cookie, { itemId: "oak-wood", quantity: 3 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      itemId: "oak-wood",
      quantity: 3,
      goldEarned: 6,
      items: [
        { itemId: "gold", quantity: 16 },
        { itemId: "oak-wood", quantity: 2 },
        { itemId: "royal-acorn", quantity: 1 },
      ],
    });
    expect(((await (await call(app, "POST", SALES, cookie, { itemId: "royal-acorn", quantity: 1 })).json()) as { goldEarned: number }).goldEarned).toBe(50);
    expect(await backpack(farmId)).toEqual({ gold: 66, "oak-wood": 2 });
  });

  it.each([
    [{ itemId: "stone", quantity: 1 }, 400, "not_for_sale"],
    [{ itemId: "axe", quantity: 1 }, 400, "not_for_sale"],
    [{ itemId: "oak-wood", quantity: 0 }, 400, "bad_request"],
    [{ itemId: "oak-wood", quantity: 1.5 }, 400, "bad_request"],
    [{ itemId: "oak-wood", quantity: 6 }, 409, "not_enough"],
  ])("%o is %s %s, and nothing changes", async (body, status, code) => {
    const { cookie, farmId } = await seller({ gold: 1, "oak-wood": 5, stone: 2, axe: 1 });
    const res = await call(app, "POST", SALES, cookie, body);
    expect(res.status).toBe(status);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(code);
    expect(await backpack(farmId)).toEqual({ gold: 1, "oak-wood": 5, stone: 2, axe: 1 });
  });
});

describe("TOWN-4: the free Axe", () => {
  it("once, to someone without one", async () => {
    const { cookie, farmId } = await seller({ gold: 3 });
    const res = await call(app, "POST", PURCHASES, cookie, { itemId: "axe" });
    expect(res.status).toBe(200);
    expect(await backpack(farmId)).toEqual({ gold: 3, axe: 1 });
    const again = await call(app, "POST", PURCHASES, cookie, { itemId: "axe" });
    expect(again.status).toBe(409);
    expect(((await again.json()) as { error: { code: string } }).error.code).toBe("already_have");
    expect(await backpack(farmId)).toEqual({ gold: 3, axe: 1 });
  });

  it("Walter sells nothing else", async () => {
    const { cookie, farmId } = await seller({ gold: 100 });
    expect((await call(app, "POST", PURCHASES, cookie, { itemId: "pickaxe" })).status).toBe(400);
    expect(await backpack(farmId)).toEqual({ gold: 100 });
  });
});

describe("BE-7: pages from before Walter took over", () => {
  it("still sell wood at Timber's old address", async () => {
    const { cookie, farmId } = await seller({ "oak-wood": 2 });
    expect((await call(app, "GET", "/api/v1/me/timber", cookie)).status).toBe(200);
    expect((await call(app, "POST", "/api/v1/me/timber/sales", cookie, { itemId: "oak-wood", quantity: 2 })).status).toBe(200);
    expect(await backpack(farmId)).toEqual({ gold: 4 });
  });
});
