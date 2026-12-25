import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/gathering.md and docs/design/town.md, the tool tiers (server side).

let players = 0;

async function player(app: ReturnType<typeof createApp>, items: Record<string, number>, energy = 1000) {
  const cookie = await signedInFarm();
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `BraveBadger${100 + ++players}`, iconId: "fox" })).status).toBe(201);
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("update characters set energy = ? where farm_id = ?").bind(energy, farmId).run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

async function backpack(farmId: string) {
  const rows = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(rows.results.map((r) => [r.item_id, r.quantity]));
}
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;

const GATHERS = [
  ["fishing-pole", "/api/v1/me/fishing/casts", { spotId: "puddlewick-pond" }, "trout", "Too tired to fish. You need 20 energy."],
  ["pickaxe", "/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }, "stone", "Too tired to mine. You need 20 energy."],
  ["axe", "/api/v1/me/foraging/forages", { woodlandId: "blossomwood-grove" }, "oak-wood", "Too tired to forage. You need 20 energy."],
] as const;

describe("GATHER-3, GATHER-8, GATHER-9: a go with better tools", () => {
  it.each(GATHERS)("a Necronium %s: 2 energy and 1 find, in use before any pick, even with the others in the Bag", async (kind, path, body, item) => {
    const app = createApp(() => NOW, (sides) => (sides === 100 ? 99 : 0));
    const { cookie, farmId } = await player(app, { [kind]: 1, [`stone-${kind}`]: 1, [`necronium-${kind}`]: 1 });
    const answer = (await (await call(app, "POST", path, cookie, body)).json()) as Record<string, unknown>;
    expect(answer.find ?? answer.catch).toEqual({ itemId: item, quantity: 1 });
    expect(await energyOf(farmId)).toBe(980);
    expect((await backpack(farmId))[item]).toBe(1);
  });

  it.each(GATHERS)("no Wooden %s needed; a miss costs the tool's energy too", async (kind, path, body) => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player(app, { [`iron-${kind}`]: 1 });
    expect((await call(app, "POST", path, cookie, body)).status).toBe(200);
    expect(await energyOf(farmId)).toBe(950);
  });

  it.each(GATHERS)("GATHER-2: with a Necronium %s, 2 energy is enough and 1 is too tired", async (kind, path, body, _item, message) => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player(app, { [`necronium-${kind}`]: 1 }, 1);
    const res = await call(app, "POST", path, cookie, body);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "too_tired", message } });
    await env.DB.prepare("update characters set energy = 20 where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", path, cookie, body)).status).toBe(200);
    expect(await energyOf(farmId)).toBe(0);
  });
});

describe("TOWN-7: buying a better tool", () => {
  const app = createApp(() => NOW);
  const buy = (cookie: string, body: unknown) => call(app, "POST", "/api/v1/me/rocky/purchases", cookie, body);

  it("an Iron one, with the old one kept; the Peachies go", async () => {
    const { cookie, farmId } = await player(app, { gold: 1200, pickaxe: 1 });
    const res = await buy(cookie, { itemId: "iron-pickaxe" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ itemId: "iron-pickaxe", quantity: 1, goldSpent: 1000 });
    expect(await backpack(farmId)).toEqual({ gold: 200, pickaxe: 1, "iron-pickaxe": 1 });
  });

  it.each(["stone", "copper", "gold", "diamond", "darksteel", "mythreal", "adamantine", "necronium"])("no %s one: it can only be made", async (tier) => {
    const { cookie, farmId } = await player(app, { gold: 9000 });
    const res = await buy(cookie, { itemId: `${tier}-pickaxe` });
    expect([res.status, ((await res.json()) as { error: { code: string } }).error.code]).toEqual([400, "not_for_sale"]);
    expect(await backpack(farmId)).toEqual({ gold: 9000 });
  });

  it("spending the last Peachies removes its row", async () => {
    const { cookie, farmId } = await player(app, { gold: 1000 });
    expect((await buy(cookie, { itemId: "iron-pickaxe" })).status).toBe(200);
    expect(await backpack(farmId)).toEqual({ "iron-pickaxe": 1 });
  });

  it.each([
    [{ gold: 999 }, { itemId: "iron-pickaxe" }, 409, "not_enough_gold"],
    [{ gold: 5, "iron-pickaxe": 1 }, { itemId: "iron-pickaxe" }, 409, "not_enough_gold"],
    [{ gold: 9000 }, { itemId: "iron-pickaxe", quantity: 2 }, 400, "bad_request"],
    [{ gold: 9000 }, { itemId: "iron-axe" }, 400, "not_for_sale"],
  ])("%o buying %o: %s %s, nothing changes", async (items, body, status, code) => {
    const { cookie, farmId } = await player(app, items as unknown as Record<string, number>);
    const res = await buy(cookie, body);
    expect(res.status).toBe(status);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(code);
    expect(await backpack(farmId)).toEqual(items);
  });

  it("any number of the same one, and two at once never spend Peachies they don't have", async () => {
    const { cookie, farmId } = await player(app, { gold: 2400 });
    const results = await Promise.all(Array.from({ length: 5 }, () => buy(cookie, { itemId: "iron-pickaxe" })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 409, 409, 409]);
    expect(await backpack(farmId)).toEqual({ gold: 400, "iron-pickaxe": 2 });
  });
});
