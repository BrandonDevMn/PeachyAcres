import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/town.md (server side).

const app = createApp(() => NOW, () => 0);
const SALES = "/api/v1/me/gill/sales";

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

describe("TOWN-2: Gill's prices", () => {
  it("answers what he pays for every fish", async () => {
    const res = await call(app, "GET", "/api/v1/me/gill", await signedInFarm());
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      prices: [
        { itemId: "trout", price: 5 },
        { itemId: "puddle-perch", price: 5 },
        { itemId: "clover-carp", price: 15 },
        { itemId: "buttermilk-catfish", price: 15 },
        { itemId: "honeycomb-bream", price: 40 },
        { itemId: "bluebell-betta", price: 40 },
        { itemId: "thunder-pike", price: 100 },
        { itemId: "lanternfin", price: 100 },
        { itemId: "golden-peach-koi", price: 500 },
        { itemId: "moonlit-sturgeon", price: 500 },
        { itemId: "starfall-dragonfish", price: 2500 },
        { itemId: "aurora-ray", price: 2500 },
        { itemId: "bloom-bass", price: 50 },
        { itemId: "sunburn-trout", price: 50 },
        { itemId: "pumpkin-perch", price: 50 },
        { itemId: "frostbite-flounder", price: 50 },
      ],
      stock: [
      { itemId: "fishing-pole", price: 0 },
      { itemId: "iron-fishing-pole", price: 1000 },
    ], // docs/design/town.md
    });
    expect((await call(app, "GET", "/api/v1/me/gill")).status).toBe(401);
  });
});

describe("TOWN-3: selling", () => {
  it("sell 1: one fish out, its price in", async () => {
    const { cookie, farmId } = await seller({ gold: 10, trout: 3 });
    const res = await call(app, "POST", SALES, cookie, { itemId: "trout", quantity: 1 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      itemId: "trout",
      quantity: 1,
      goldEarned: 5,
      items: [
        { itemId: "gold", quantity: 15 },
        { itemId: "trout", quantity: 2 },
      ],
    });
    expect(await backpack(farmId)).toEqual({ gold: 15, trout: 2 });
  });

  it("sell exactly half: the other half stays (bug 2026-12-19)", async () => {
    const { cookie, farmId } = await seller({ trout: 4 });
    const res = await call(app, "POST", SALES, cookie, { itemId: "trout", quantity: 2 });
    expect(res.status).toBe(200);
    expect(await backpack(farmId)).toEqual({ gold: 10, trout: 2 });
  });

  it("sell all: the row goes, and Peachies appears even if there was none", async () => {
    const { cookie, farmId } = await seller({ "bloom-bass": 2, "fishing-pole": 1 });
    const res = await call(app, "POST", SALES, cookie, { itemId: "bloom-bass", quantity: 2 });
    expect(((await res.json()) as { goldEarned: number }).goldEarned).toBe(100);
    expect(await backpack(farmId)).toEqual({ gold: 100, "fishing-pole": 1 });
  });
});

describe("TOWN-3: what can't be sold", () => {
  it.each([
    [{ itemId: "gold", quantity: 1 }, 400, "not_for_sale"],
    [{ itemId: "fishing-pole", quantity: 1 }, 400, "not_for_sale"],
    [{ itemId: "trout", quantity: 0 }, 400, "bad_request"],
    [{ itemId: "trout", quantity: 1.5 }, 400, "bad_request"],
    [{ itemId: "trout", quantity: 4 }, 409, "not_enough"],
    [{ itemId: "pumpkin-perch", quantity: 1 }, 409, "not_enough"],
  ])("%o → %s %s, nothing changes", async (sale, status, code) => {
    const { cookie, farmId } = await seller({ gold: 10, trout: 3, "fishing-pole": 1 });
    const res = await call(app, "POST", SALES, cookie, sale);
    expect(res.status).toBe(status);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(code);
    expect(await backpack(farmId)).toEqual({ gold: 10, trout: 3, "fishing-pole": 1 });
  });

  it("not JSON is 400", async () => {
    const { cookie } = await seller({});
    expect((await call(app, "POST", SALES, cookie, "{nope")).status).toBe(400);
  });
});

describe("TOWN-3: two sales at once never oversell", () => {
  it("five 'sell 2' at once with 5 trout: two succeed", async () => {
    const { cookie, farmId } = await seller({ trout: 5 });
    const results = await Promise.all(Array.from({ length: 5 }, () => call(app, "POST", SALES, cookie, { itemId: "trout", quantity: 2 })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 409, 409, 409]);
    expect(await backpack(farmId)).toEqual({ gold: 20, trout: 1 });
  });
});
