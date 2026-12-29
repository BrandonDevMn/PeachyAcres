import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";
import { type ToolKind, toolsOf } from "../../src/shared/tools";

// Covers docs/design/town.md (server side). Same machinery as
// Rocky's and Timber's.

/** TOWN-7: a tool's Stone to Diamond tiers as a shop lists them (tool-bonuses.test.ts pins the prices). */
const better = (kind: ToolKind) => toolsOf(kind).filter((t) => t.price).map(({ itemId, price }) => ({ itemId, price }));

const app = createApp(() => NOW, () => 0);
const SALES = "/api/v1/me/marnie/sales";

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

async function seller(items: Record<string, number>) {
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

describe("TOWN-2: Marnie's prices", () => {
  it("15 for each monster's keepsake, 100 to 800 for the bosses', and the free Sword (docs/design/town.md)", async () => {
    const res = await call(app, "GET", "/api/v1/me/marnie", await signedInFarm());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      // TOWN-10\'s are in game/selling.test.ts.
      prices: expect.arrayContaining([
        { itemId: "bone", price: 15 },
        { itemId: "serpent-scale", price: 15 },
        { itemId: "tuft-of-fur", price: 15 },
        // docs/design/mine-bosses.md.
        { itemId: "shed-snakeskin", price: 100 },
        { itemId: "iron-heart", price: 200 },
        { itemId: "ember-scale", price: 300 },
        { itemId: "diamond-monocle", price: 400 },
        { itemId: "cracked-helm", price: 500 },
        { itemId: "velvet-cape", price: 600 },
        { itemId: "spiked-shell", price: 700 },
        { itemId: "cursed-crown", price: 800 },
      ]),
      stock: [{ itemId: "sword", price: 0 }, ...better("sword"), { itemId: "iron-armor", price: 1000 }],
    });
    expect((await call(app, "GET", "/api/v1/me/marnie")).status).toBe(401);
  });
});

describe("TOWN-3: selling to Marnie", () => {
  it("keepsakes out and Peachies in, together", async () => {
    const { cookie, farmId } = await seller({ bone: 2, "tuft-of-fur": 1 });
    const res = await call(app, "POST", SALES, cookie, { itemId: "bone", quantity: 2 });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { goldEarned: number }).goldEarned).toBe(30);
    expect(await backpack(farmId)).toEqual({ gold: 30, "tuft-of-fur": 1 });
  });

  it.each([
    [{ itemId: "stone", quantity: 1 }, 400, "not_for_sale"],
    [{ itemId: "bone", quantity: 0 }, 400, "bad_request"],
    [{ itemId: "bone", quantity: 3 }, 409, "not_enough"],
  ])("%o is %s %s, and nothing changes", async (body, status, code) => {
    const { cookie, farmId } = await seller({ bone: 2, stone: 1 });
    const res = await call(app, "POST", SALES, cookie, body);
    expect(res.status).toBe(status);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(code);
    expect(await backpack(farmId)).toEqual({ bone: 2, stone: 1 });
  });

  it("she sells nothing else, and gives one Sword to someone without (docs/design/town.md)", async () => {
    const { cookie, farmId } = await seller({ gold: 50 });
    expect((await call(app, "POST", "/api/v1/me/marnie/purchases", cookie, { itemId: "bone" })).status).toBe(400);
    expect((await call(app, "POST", "/api/v1/me/marnie/purchases", cookie, { itemId: "sword" })).status).toBe(200);
    expect(await backpack(farmId)).toEqual({ gold: 50, sword: 1 });
    const again = await call(app, "POST", "/api/v1/me/marnie/purchases", cookie, { itemId: "sword" });
    expect(again.status).toBe(409);
    expect(await backpack(farmId)).toEqual({ gold: 50, sword: 1 });
  });
});
