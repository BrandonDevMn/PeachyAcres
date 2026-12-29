import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { FISH, FISH_BY_RARITY, isFish } from "../../src/shared/fish";
import { ITEMS } from "../../src/shared/items";
import { PONDS } from "../../src/shared/ponds";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/aquarium.md (server side).

const app = createApp(() => NOW, () => 0);
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function farmer(items: Record<string, number>, built = true) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, health, health_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, 0, 100, 10, 10, 0, 1)")
    .bind(farmId, `Finn ${++players}`, `finn ${players}`, NOW)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  if (built) await env.DB.prepare("insert into aquariums (farm_id, number, id, built_at) values (?, 1, ?, 0)").bind(farmId, `tank-${farmId}`).run();
  return { cookie, farmId };
}
async function bag(farmId: string) {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
}
const inTank = async (cookie: string) => (await json(await call(app, "GET", AQUARIUM, cookie))).fish.map((f: { itemId: string }) => f.itemId);

const AQUARIUM = "/api/v1/me/aquarium";
const add = (cookie: string, itemId: unknown) => call(app, "POST", `${AQUARIUM}/fish`, cookie, { itemId });
const remove = (cookie: string, itemId: unknown) => call(app, "POST", `${AQUARIUM}/removals`, cookie, { itemId });

describe("AQUA-1: Walter builds one aquarium", () => {
  it("for Wood Planks, Glass and Peachies, once, whatever the taps", async () => {
    const { cookie, farmId } = await farmer({ "wood-planks": 50, glass: 45, gold: 1200 }, false);
    expect(await json(await call(app, "GET", AQUARIUM, cookie))).toEqual({ built: false, cost: { "wood-planks": 5, glass: 5, gold: 500 }, capacity: 10, fish: [] });
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", AQUARIUM, cookie)));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await json(answers.find((r) => r.status === 409)!)).error).toEqual({ code: "already_have", message: "You already have an aquarium." });
    expect(await json(answers.find((r) => r.status === 201)!)).toMatchObject({ built: true, fish: [] });
    expect(await bag(farmId)).toEqual({ "wood-planks": 45, glass: 40, gold: 700 });
  });

  it("refusals: short, and no character", async () => {
    const { cookie, farmId } = await farmer({ "wood-planks": 5, glass: 4, gold: 500 }, false);
    expect((await json(await call(app, "POST", AQUARIUM, cookie))).error).toEqual({ code: "not_enough", message: "You need 1 more Glass." });
    expect(await bag(farmId)).toEqual({ "wood-planks": 5, glass: 4, gold: 500 });
    expect((await call(app, "POST", AQUARIUM, await signedInFarm())).status).toBe(404);
  });
});

describe("AQUA-3: what's a fish", () => {
  it("one shared list, with every pond's fish; Cooked Fish isn't one", () => {
    const ids = ITEMS.map((i) => i.id as string);
    for (const id of FISH) expect(ids).toContain(id);
    for (const p of PONDS) expect(isFish(p.fish)).toBe(true);
    for (const id of FISH) expect(balance.shops.buys.gill).toHaveProperty(id);
    for (const id of Object.values(FISH_BY_RARITY).flat()) expect(isFish(id)).toBe(true);
    for (const id of ["cooked-fish", "stone", "constructor", undefined, 3]) expect(isFish(id)).toBe(false);
  });
});

describe("AQUA-4: adding and taking out", () => {
  it("each moves 1 fish between the Bag and the tank, free, with no energy at all", async () => {
    const { cookie, farmId } = await farmer({ trout: 2, "bloom-bass": 1 });
    const first = await json(await add(cookie, "trout"));
    expect(first).toMatchObject({ built: true, fish: [{ itemId: "trout" }], items: expect.arrayContaining([{ itemId: "trout", quantity: 1 }]) });
    await add(cookie, "bloom-bass");
    await add(cookie, "trout");
    expect((await inTank(cookie)).sort()).toEqual(["bloom-bass", "trout", "trout"]);
    expect(await bag(farmId)).toEqual({});
    const kept = (await json(await call(app, "GET", AQUARIUM, cookie))).fish.map((f: { id: string }) => f.id);
    expect(new Set(kept).size).toBe(3);
    const out = await json(await remove(cookie, "trout"));
    expect(out.fish).toHaveLength(2);
    for (const f of out.fish) expect(kept).toContain(f.id);
    expect(await bag(farmId)).toEqual({ trout: 1 });
    expect((await env.DB.prepare("select energy, day_count from characters where farm_id = ?").bind(farmId).first())).toEqual({ energy: 0, day_count: 0 });
  });

  it("two taps at once never add a fish that isn't there, or take one out twice", async () => {
    const { cookie, farmId } = await farmer({ trout: 1 });
    expect((await Promise.all([add(cookie, "trout"), add(cookie, "trout")])).map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await inTank(cookie)).toEqual(["trout"]);
    expect((await Promise.all([remove(cookie, "trout"), remove(cookie, "trout")])).map((r) => r.status).sort()).toEqual([200, 404]);
    expect(await inTank(cookie)).toEqual([]);
    expect(await bag(farmId)).toEqual({ trout: 1 });
  });
});

describe("AQUA-4: several at once", () => {
  const several = (cookie: string, itemId: string, quantity: unknown) => call(app, "POST", `${AQUARIUM}/fish`, cookie, { itemId, quantity });
  it("all of them or none: not more than the Bag has, nor than there's room for", async () => {
    const { cookie, farmId } = await farmer({ trout: 9, "bloom-bass": 4 });
    const body = await json(await several(cookie, "trout", 7));
    expect([body.fish.length, new Set(body.fish.map((f: { id: string }) => f.id)).size]).toEqual([7, 7]);
    expect(await bag(farmId)).toEqual({ trout: 2, "bloom-bass": 4 });
    expect((await json(await several(cookie, "bloom-bass", 4))).error).toEqual({ code: "already_full", message: "There's only room for 3 more." });
    expect((await json(await several(cookie, "trout", 3))).error).toEqual({ code: "not_enough", message: "You don't have that many." });
    for (const n of [0, -1, 1.5, "2"]) expect((await several(cookie, "trout", n)).status).toBe(400);
    const both = await Promise.all([several(cookie, "bloom-bass", 3), several(cookie, "bloom-bass", 3)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await inTank(cookie)).toHaveLength(10);
    expect(await bag(farmId)).toEqual({ trout: 2, "bloom-bass": 1 });
  });
});

describe("AQUA-5: fish stay", () => {
  it("nights change nothing, and Gill can't be sold one that's in the tank", async () => {
    const { cookie } = await farmer({ trout: 1 });
    await add(cookie, "trout");
    for (let night = 0; night < 3; night++) await call(app, "POST", "/api/v1/me/sleep", cookie);
    expect(await inTank(cookie)).toEqual(["trout"]);
    expect((await call(app, "POST", "/api/v1/me/gill/sales", cookie, { itemId: "trout", quantity: 1 })).status).toBe(409);
  });
});

describe("AQUA-2, AQUA-6: how many fit, and refusals", () => {
  it("holds its capacity, even with taps at once, and then says it's full", async () => {
    const { cookie, farmId } = await farmer({ trout: 12 });
    for (let i = 1; i < balance.aquarium.capacity; i++) expect((await add(cookie, "trout")).status).toBe(200);
    const last = await Promise.all([add(cookie, "trout"), add(cookie, "trout")]);
    expect(last.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await json(last.find((r) => r.status === 409)!)).error).toEqual({ code: "already_full", message: "The tank is full." });
    expect(await inTank(cookie)).toHaveLength(10);
    expect(await bag(farmId)).toEqual({ trout: 2 });
  });

  it("no aquarium, none in the Bag, not a fish, none in the tank: nothing changes", async () => {
    const none = await farmer({ trout: 1 }, false);
    expect((await json(await add(none.cookie, "trout"))).error.code).toBe("no_aquarium");
    expect((await json(await remove(none.cookie, "trout"))).error.code).toBe("no_aquarium");
    expect(await bag(none.farmId)).toEqual({ trout: 1 });
    const { cookie, farmId } = await farmer({ "cooked-fish": 1 });
    expect((await json(await add(cookie, "trout"))).error).toEqual({ code: "not_enough", message: "You have no Trout." });
    for (const id of ["cooked-fish", "constructor", undefined]) {
      expect((await add(cookie, id)).status).toBe(400);
      expect((await remove(cookie, id)).status).toBe(400);
    }
    expect((await remove(cookie, "trout")).status).toBe(404);
    expect((await call(app, "POST", `${AQUARIUM}/fish`, cookie)).status).toBe(400);
    expect(await bag(farmId)).toEqual({ "cooked-fish": 1 });
  });
});
