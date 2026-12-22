import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/town.md (server side).

const app = createApp(() => NOW);

async function farmWith(items: Record<string, number>) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

async function backpack(farmId: string) {
  const rows = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? order by item_id").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(rows.results.map((r) => [r.item_id, r.quantity]));
}

describe("TOWN-4: taking the starter when you have none", () => {
  it.each([
    ["gill", "fishing-pole"],
    ["rocky", "pickaxe"],
  ])("%s gives a %s for 0 Peachies", async (merchant, itemId) => {
    const { cookie, farmId } = await farmWith({ gold: 10 });
    const res = await call(app, "POST", `/api/v1/me/${merchant}/purchases`, cookie, { itemId });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as { items: unknown };
    expect(body).toEqual({ itemId, quantity: 1, goldSpent: 0, items: body.items, tools: [{ itemId, id: null, usesLeft: 100, count: 1, inUse: true }] });
    expect(await backpack(farmId)).toEqual({ gold: 10, [itemId]: 1 });
  });
});

describe("TOWN-4: you can't take another", () => {
  it("409 already_have, nothing changes", async () => {
    const { cookie, farmId } = await farmWith({ gold: 10, pickaxe: 1 });
    const res = await call(app, "POST", "/api/v1/me/rocky/purchases", cookie, { itemId: "pickaxe" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "already_have", message: "You already have one." } });
    expect(await backpack(farmId)).toEqual({ gold: 10, pickaxe: 1 });
  });

  it("any tier of that tool counts; another kind doesn't", async () => {
    const { cookie, farmId } = await farmWith({ "diamond-pickaxe": 1, axe: 1 });
    expect((await call(app, "POST", "/api/v1/me/rocky/purchases", cookie, { itemId: "pickaxe" })).status).toBe(409);
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'diamond-pickaxe'").bind(farmId).run();
    expect((await call(app, "POST", "/api/v1/me/rocky/purchases", cookie, { itemId: "pickaxe" })).status).toBe(200);
  });
});

describe("TOWN-4: only what they sell, and never two", () => {
  it.each([
    ["gill", { itemId: "pickaxe" }],
    ["rocky", { itemId: "fishing-pole" }],
    ["gill", { itemId: "gold" }],
    ["rocky", {}],
  ])("%s %o: 400 not_for_sale", async (merchant, body) => {
    const { cookie, farmId } = await farmWith({ gold: 10 });
    const res = await call(app, "POST", `/api/v1/me/${merchant}/purchases`, cookie, body);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("not_for_sale");
    expect(await backpack(farmId)).toEqual({ gold: 10 });
  });

  it("not JSON is 400", async () => {
    const { cookie } = await farmWith({});
    expect((await call(app, "POST", "/api/v1/me/gill/purchases", cookie, "{nope")).status).toBe(400);
  });

  it("five at once give one", async () => {
    const { cookie, farmId } = await farmWith({});
    const results = await Promise.all(Array.from({ length: 5 }, () => call(app, "POST", "/api/v1/me/gill/purchases", cookie, { itemId: "fishing-pole" })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409]);
    expect(await backpack(farmId)).toEqual({ "fishing-pole": 1 });
  });
});

describe("BE-12: isolation", () => {
  it("A taking a tool doesn't give B one, or change B's", async () => {
    const a = await farmWith({});
    const b = await farmWith({ gold: 3 });
    expect((await call(app, "POST", "/api/v1/me/gill/purchases", a.cookie, { itemId: "fishing-pole", farmId: b.farmId })).status).toBe(200);
    expect(await backpack(b.farmId)).toEqual({ gold: 3 });
    expect(await backpack(a.farmId)).toEqual({ "fishing-pole": 1 });
  });
});
