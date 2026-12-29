import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, putInBattle, signedInFarm, wearClothes } from "../helpers/session";

// Covers docs/design/town.md TOWN-10 and TOWN-11 over the API: selling tools, clothes and the rest.

const app = createApp(() => NOW, picks(0));
let made = 0;
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field

async function seller(items: Record<string, number>) {
  const cookie = await signedInFarm();
  const { farm_id: farmId } = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!;
  const name = `SellSue${100 + ++made}`;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at) values (?, ?, ?, 'fox', 0)").bind(farmId, name, name.toLowerCase()).run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  const sell = async (who: string, itemId: string, more: object = {}) => {
    const res = await call(app, "POST", `/api/v1/me/${who}/sales`, cookie, { itemId, quantity: 1, ...more });
    return { status: res.status, body: (await res.json()) as Json };
  };
  const bag = async () => Object.fromEntries((await env.DB.prepare("select item_id as i, quantity as q from inventory where farm_id = ? order by 1").bind(farmId).all<{ i: string; q: number }>()).results.map((r) => [r.i, r.q]));
  const worn = async (id: string, itemId: string, uses: number, { rune = null as string | null, inUse = null as string | null } = {}) => {
    await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left, rune) values (?, ?, ?, ?, ?)").bind(`${farmId}-${id}`, farmId, itemId, uses, rune).run();
    if (inUse) await env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, ?, ?, ?)").bind(farmId, inUse, itemId, `${farmId}-${id}`).run();
    return `${farmId}-${id}`;
  };
  return { cookie, farmId, sell, bag, worn };
}

describe("TOWN-11: selling a tool", () => {
  it("a new one pays the whole price; a worn one for the uses it has left, and with it nothing is in use", async () => {
    const s = await seller({ "iron-pickaxe": 2 });
    const old = await s.worn("old", "iron-pickaxe", 125, { inUse: "pickaxe" });
    const first = await s.sell("rocky", "iron-pickaxe", { toolId: old });
    expect(first.body).toMatchObject({ itemId: "iron-pickaxe", quantity: 1, goldEarned: 12, tools: [{ itemId: "iron-pickaxe", id: null, usesLeft: 250, inUse: false }] });
    expect((await s.sell("rocky", "iron-pickaxe")).body).toMatchObject({ goldEarned: 24, items: [{ itemId: "gold", quantity: 36 }], tools: [] });
    expect(await s.bag()).toEqual({ gold: 36 });
  });

  it("the enchantment adds nothing, and Unbreaking's longer life isn't paid twice", async () => {
    const s = await seller({ "iron-axe": 1 });
    const id = await s.worn("e", "iron-axe", 125, { rune: "unbreaking-3" });
    expect((await s.sell("walter", "iron-axe", { toolId: id })).body.goldEarned).toBe(12);
  });

  it("two at once sell one, once", async () => {
    const s = await seller({ "stone-armor": 1, gold: 5 });
    const id = await s.worn("a", "stone-armor", 150);
    const both = await Promise.all([1, 2].map(() => s.sell("marnie", "stone-armor", { toolId: id })));
    expect(both.map((b) => b.status).sort()).toEqual([200, 409]);
    expect(await s.bag()).toEqual({ gold: 11 });
  });

  it("refused: a Trusty one, several at once, one they don't have, the wrong shop, and any in a fight", async () => {
    const s = await seller({ pickaxe: 1, "stone-pickaxe": 3 });
    expect((await s.sell("rocky", "pickaxe")).body.error).toEqual({ code: "not_for_sale", message: "Rocky doesn't buy that." });
    expect((await s.sell("rocky", "stone-pickaxe", { quantity: 2 })).status).toBe(400);
    expect((await s.sell("rocky", "stone-pickaxe", { toolId: 5 })).status).toBe(400);
    expect((await s.sell("rocky", "stone-pickaxe", { toolId: "nope" })).body.error.code).toBe("not_enough");
    expect((await s.sell("gill", "stone-pickaxe")).body.error.code).toBe("not_for_sale");
    await putInBattle(s.farmId);
    expect((await s.sell("rocky", "stone-pickaxe")).body.error.code).toBe("in_battle");
    expect(await s.bag()).toEqual({ pickaxe: 1, "stone-pickaxe": 3 });
  });
});

describe("TOWN-2: Taylor and Brewce buy too", () => {
  it("Brewce: potions, scrolls and runes", async () => {
    const s = await seller({ "health-potion": 3, "luck-2": 1 });
    expect((await s.sell("brewce", "health-potion", { quantity: 2 })).body.goldEarned).toBe(22);
    expect((await s.sell("brewce", "luck-2")).body.goldEarned).toBe(100);
    expect(await s.bag()).toEqual({ gold: 122, "health-potion": 1 });
  });

  it("AVATAR-28: Taylor buys clothes, but not the last one of something worn", async () => {
    const s = await seller({});
    await wearClothes();
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?1, 'overalls', 2) on conflict (farm_id, item_id) do update set quantity = 2").bind(s.farmId).run();
    expect((await s.sell("taylor", "overalls")).body.goldEarned).toBe(125);
    const last = await s.sell("taylor", "overalls");
    expect([last.status, last.body.error.code]).toEqual([409, "being_worn"]);
    expect((await s.bag()).overalls).toBe(1);
    const shop = (await (await call(app, "GET", "/api/v1/me/taylor", s.cookie)).json()) as Json;
    expect(shop.prices).toContainEqual({ itemId: "overalls", price: 125 });
  });
});
