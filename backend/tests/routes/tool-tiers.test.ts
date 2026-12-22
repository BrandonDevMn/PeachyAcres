import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/gathering.md and docs/design/town.md, the tool tiers (server side).

let players = 0;

async function player(app: ReturnType<typeof createApp>, items: Record<string, number>, energy = 100) {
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
  ["fishing-pole", "/api/v1/me/fishing/casts", { spotId: "puddlewick-pond" }, "trout", "Too tired to fish. You need 6 energy."],
  ["pickaxe", "/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }, "stone", "Too tired to mine. You need 6 energy."],
  ["axe", "/api/v1/me/foraging/forages", { woodlandId: "blossomwood-grove" }, "oak-wood", "Too tired to forage. You need 6 energy."],
] as const;

describe("GATHER-3, GATHER-8, GATHER-9: a go with better tools", () => {
  it.each(GATHERS)("a Diamond %s: 6 energy and up to 5, even with the others in the Bag", async (kind, path, body, item) => {
    const app = createApp(() => NOW, picks(99, 0, 4));
    const { cookie, farmId } = await player(app, { [kind]: 1, [`stone-${kind}`]: 1, [`diamond-${kind}`]: 1 });
    const answer = (await (await call(app, "POST", path, cookie, body)).json()) as Record<string, unknown>;
    expect(answer.find ?? answer.catch).toEqual({ itemId: item, quantity: 5 });
    expect(await energyOf(farmId)).toBe(94);
    expect((await backpack(farmId))[item]).toBe(5);
  });

  it.each(GATHERS)("no Wooden %s needed; a miss and a battle cost the tool's energy too", async (kind, path, body) => {
    const app = createApp(() => NOW, picks(0), undefined, picks(19, 0));
    const { cookie, farmId } = await player(app, { [`iron-${kind}`]: 1 });
    expect((await call(app, "POST", path, cookie, body)).status).toBe(200);
    expect(await energyOf(farmId)).toBe(92);
    expect(((await (await call(app, "POST", path, cookie, body)).json()) as { battle?: unknown }).battle).toBeDefined();
    expect(await energyOf(farmId)).toBe(84);
  });

  it.each(GATHERS)("GATHER-2: with a Diamond %s, 6 energy is enough and 5 is too tired", async (kind, path, body, _item, message) => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player(app, { [`diamond-${kind}`]: 1 }, 5);
    const res = await call(app, "POST", path, cookie, body);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "too_tired", message } });
    await env.DB.prepare("update characters set energy = 6 where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", path, cookie, body)).status).toBe(200);
    expect(await energyOf(farmId)).toBe(0);
  });
});

describe("TOWN-7: buying a better tool", () => {
  const app = createApp(() => NOW);
  const buy = (cookie: string, body: unknown) => call(app, "POST", "/api/v1/me/rocky/purchases", cookie, body);

  it("skips straight to any tier; the old one stays; the Gold goes", async () => {
    const { cookie, farmId } = await player(app, { gold: 1200, pickaxe: 1 });
    const res = await buy(cookie, { itemId: "diamond-pickaxe" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ itemId: "diamond-pickaxe", quantity: 1, goldSpent: 1000 });
    expect(await backpack(farmId)).toEqual({ gold: 200, pickaxe: 1, "diamond-pickaxe": 1 });
    expect((await buy(cookie, { itemId: "stone-pickaxe" })).status).toBe(200); // a worse one, for the collection
  });

  it("spending the last Gold removes its row", async () => {
    const { cookie, farmId } = await player(app, { gold: 100 });
    expect((await buy(cookie, { itemId: "stone-pickaxe" })).status).toBe(200);
    expect(await backpack(farmId)).toEqual({ "stone-pickaxe": 1 });
  });

  it.each([
    [{ gold: 99 }, { itemId: "stone-pickaxe" }, 409, "not_enough_gold"],
    [{ gold: 900, "stone-pickaxe": 1 }, { itemId: "stone-pickaxe" }, 409, "already_have"],
    [{ gold: 5, "stone-pickaxe": 1 }, { itemId: "stone-pickaxe" }, 409, "already_have"],
    [{ gold: 900 }, { itemId: "stone-pickaxe", quantity: 2 }, 400, "bad_request"],
    [{ gold: 900 }, { itemId: "stone-axe" }, 400, "not_for_sale"],
  ])("%o buying %o: %s %s, nothing changes", async (items, body, status, code) => {
    const { cookie, farmId } = await player(app, items as unknown as Record<string, number>);
    const res = await buy(cookie, body);
    expect(res.status).toBe(status);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe(code);
    expect(await backpack(farmId)).toEqual(items);
  });

  it("five at once buy one and pay once", async () => {
    const { cookie, farmId } = await player(app, { gold: 1000 });
    const results = await Promise.all(Array.from({ length: 5 }, () => buy(cookie, { itemId: "iron-pickaxe" })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409]);
    expect(await backpack(farmId)).toEqual({ gold: 750, "iron-pickaxe": 1 });
  });
});
