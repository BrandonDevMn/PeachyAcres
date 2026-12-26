import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { CLOTHES, clothesFor } from "../../src/shared/avatar";
import { balance } from "../../src/shared/balance";
import { RESIDENTS, TOWNSPEOPLE } from "../../src/shared/townspeople";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/town.md: Seams Right, Taylor Hemmings' shop.

const app = createApp(() => NOW);
const SHOP = "/api/v1/me/taylor";
const PRICE = balance.shops.clothesPrice;

async function shopper(userName: string, gold: number) {
  const cookie = await signedInFarm();
  await call(app, "POST", "/api/v1/me/character", cookie, { userName });
  const farm = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>();
  await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'gold'").bind(farm!.farm_id).run();
  if (gold) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', ?)").bind(farm!.farm_id, gold).run();
  return cookie;
}
const buy = (cookie: string | undefined, body: unknown) => call(app, "POST", `${SHOP}/purchases`, cookie, body);
const bag = async (cookie: string) => Object.fromEntries(((await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()) as { items: { itemId: string; quantity: number }[] }).items.map((i) => [i.itemId, i.quantity]));
const code = async (res: Response) => [res.status, ((await res.json()) as { error?: { code: string } }).error?.code];

describe("TOWN-9: sets", () => {
  it("Core is for sale in every season, all 42, and the Jack-o'-lantern in none", async () => {
    for (const month of ["sprong", "soomer", "fumble", "winturr"] as const) expect(clothesFor(month)).toEqual(CLOTHES.filter((w) => w.id !== "jack-o-lantern"));
    const cookie = await shopper("TaylorSets1", 0);
    const { stock } = (await (await call(app, "GET", SHOP, cookie)).json()) as { stock: { itemId: string; price: number }[] };
    expect(stock).toEqual(clothesFor("sprong").map(({ id }) => ({ itemId: id, price: 250 })));
    expect(stock).toHaveLength(42);
  });
});

describe("TOWN-8: buying clothes", () => {
  it("takes the Peachies and gives one; a second one too", async () => {
    const cookie = await shopper("TaylorBuys1", PRICE * 2 + 1);
    const res = await buy(cookie, { itemId: "raincoat" });
    expect([res.status, await res.json()]).toMatchObject([200, { itemId: "raincoat", quantity: 1, goldSpent: PRICE }]);
    expect(await bag(cookie)).toMatchObject({ raincoat: 1, gold: PRICE + 1 });
    await buy(cookie, { itemId: "raincoat" });
    expect(await bag(cookie)).toMatchObject({ raincoat: 2, gold: 1 });
    expect(await code(await buy(cookie, { itemId: "raincoat" }))).toEqual([409, "not_enough_gold"]);
    expect(await bag(cookie)).toMatchObject({ raincoat: 2, gold: 1 });
  });

  it("two at once with Peachies for one give one", async () => {
    const cookie = await shopper("TaylorTwice1", PRICE);
    const all = await Promise.all([buy(cookie, { itemId: "goggles" }), buy(cookie, { itemId: "goggles" })]);
    expect(all.map((r) => r.status).sort()).toEqual([200, 409]);
    const has = await bag(cookie);
    expect([has.goggles, has.gold ?? 0]).toEqual([1, 0]);
  });

  it("only what's in a set, and only with a session", async () => {
    const cookie = await shopper("TaylorNot1", 1000);
    for (const itemId of ["jack-o-lantern", "stone", "heels", undefined]) expect(await code(await buy(cookie, { itemId }))).toEqual([400, "not_for_sale"]);
    expect(await code(await buy(cookie, "{"))).toEqual([400, "bad_request"]);
    expect((await buy(undefined, { itemId: "goggles" })).status).toBe(401);
  });
});

describe("TOWN-1, TOWN-2: Taylor", () => {
  it("lives after Daisy, posts no jobs and has no hearts", () => {
    expect(RESIDENTS).toEqual(["gill", "rocky", "petunia", "marnie", "bonnie", "walter", "brewce", "daisy", "taylor", "lola", "buddy", "paige"]);
    expect(TOWNSPEOPLE).not.toContain("taylor");
  });
});
