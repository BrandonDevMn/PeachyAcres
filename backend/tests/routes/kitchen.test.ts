import { FISH_BY_RARITY } from "../../src/shared/fish";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/kitchen.md (server side; in a battle: battle.test.ts).

const app = createApp(() => NOW, () => 0);
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function farmer(items: Record<string, number>, { energy = 500, health = 5 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, health, health_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, 10, 0, 1)")
    .bind(farmId, `Cook ${++players}`, `cook ${players}`, NOW, energy, health)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  return { cookie, farmId };
}
async function bag(farmId: string) {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
}
const statsOf = (farmId: string) => env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first<{ energy: number; health: number }>();

const KITCHEN = "/api/v1/me/kitchen";
const MEALS = "/api/v1/me/inventory/meals";
const EGGS = balance.food["scrambled-eggs"];
const eat = (cookie: string, itemId = "scrambled-eggs") => call(app, "POST", MEALS, cookie, { itemId });

describe("COOK-1, COOK-2, COOK-3: the kitchen", () => {
  it("is built once, then cooks Scrambled Eggs from Coal and an Egg", async () => {
    const cost = balance.kitchen.cost;
    const { cookie, farmId } = await farmer({ ...cost, coal: 2, egg: 1 });
    expect((await json(await call(app, "POST", `${KITCHEN}/crafts`, cookie, { itemId: "scrambled-eggs" }))).error.code).toBe("no_kitchen");
    const built = await Promise.all([0, 1].map(() => call(app, "POST", KITCHEN, cookie)));
    expect(built.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await bag(farmId)).toEqual({ coal: 2, egg: 1 });
    expect((await json(await call(app, "GET", KITCHEN, cookie))).recipes).toEqual(
      [["scrambled-eggs", { coal: 1, egg: 1 }], ["cooked-fish", { coal: 1, trout: 1 }], ["coffee", { coal: 1, "coffee-beans": 1 }]].map(([itemId, needs]) => ({ itemId, needs, energy: balance.kitchen.energy, ...(itemId === "cooked-fish" && { swap: { item: "trout", for: FISH_BY_RARITY.common } }) })),
    );
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", `${KITCHEN}/crafts`, cookie, { itemId: "scrambled-eggs" })));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await bag(farmId)).toEqual({ coal: 1, "scrambled-eggs": 1 });
    expect((await statsOf(farmId))!.energy).toBe(500 - balance.kitchen.energy);
    // Tools are the workbench's.
    expect((await call(app, "POST", `${KITCHEN}/crafts`, cookie, { itemId: "stone-axe" })).status).toBe(400);
  });

  it.each([["cooked-fish", "trout"], ["coffee", "coffee-beans"]])("makes %s from Coal and %s", async (dish, from) => {
    const { cookie, farmId } = await farmer({ coal: 1, [from]: 1 });
    await env.DB.prepare("insert into kitchens (farm_id, id, built_at) values (?, 'k', 0)").bind(farmId).run();
    expect((await call(app, "POST", `${KITCHEN}/crafts`, cookie, { itemId: dish })).status).toBe(200);
    expect(await bag(farmId)).toEqual({ [dish]: 1 });
  });

  it("COOK-2: Cooked Fish takes the Common fish the player picks, and no other fish", async () => {
    const { cookie, farmId } = await farmer({ coal: 3, trout: 1, "puddle-perch": 1, "clover-carp": 1, "bloom-bass": 1 });
    await env.DB.prepare("insert into kitchens (farm_id, id, built_at) values (?, 'k', 0)").bind(farmId).run();
    const cook = (pick?: unknown, itemId = "cooked-fish") => call(app, "POST", `${KITCHEN}/crafts`, cookie, { itemId, with: pick });
    for (const no of ["clover-carp", "bloom-bass", "coal", 7, null]) expect((await cook(no)).status).toBe(400);
    expect((await cook("trout", "scrambled-eggs")).status).toBe(400);
    expect((await cook("puddle-perch")).status).toBe(200);
    expect(await bag(farmId)).toEqual({ coal: 2, trout: 1, "clover-carp": 1, "bloom-bass": 1, "cooked-fish": 1 });
    expect((await json(await cook("puddle-perch"))).error).toEqual({ code: "not_enough", message: "You need 1 more Puddle Perch." });
    // BE-7: an old page names none, and means the Trout.
    expect((await cook()).status).toBe(200);
    expect(await bag(farmId)).toEqual({ coal: 1, "clover-carp": 1, "bloom-bass": 1, "cooked-fish": 2 });
  });

  it("too tired to cook takes nothing", async () => {
    const { cookie, farmId } = await farmer({ coal: 1, egg: 1 }, { energy: 0 });
    await env.DB.prepare("insert into kitchens (farm_id, id, built_at) values (?, 'k', 0)").bind(farmId).run();
    expect((await json(await call(app, "POST", `${KITCHEN}/crafts`, cookie, { itemId: "scrambled-eggs" }))).error).toEqual({ code: "too_tired", message: "You need 10 energy to cook." });
    expect(await bag(farmId)).toEqual({ coal: 1, egg: 1 });
  });
});

describe("COOK-4: eating", () => {
  it("takes one and adds its health and energy", async () => {
    const { cookie, farmId } = await farmer({ "scrambled-eggs": 2 });
    const body = await json(await eat(cookie));
    expect(body).toMatchObject({ itemId: "scrambled-eggs", ...EGGS, items: [{ itemId: "scrambled-eggs", quantity: 1 }] });
    expect(await statsOf(farmId)).toEqual({ energy: 500 + EGGS.energy, health: 5 + EGGS.health });
  });

  it("Coffee gives energy and no health; Cooked Fish the same as Scrambled Eggs", async () => {
    expect(balance.food.coffee).toEqual({ health: 0, energy: 500 });
    expect(balance.food["cooked-fish"]).toEqual(EGGS);
    const { cookie, farmId } = await farmer({ coffee: 1 });
    expect(await json(await eat(cookie, "coffee"))).toMatchObject({ itemId: "coffee", health: 0, energy: 500, items: [] });
    expect(await statsOf(farmId)).toEqual({ energy: 1000, health: 5 });
  });

  it("never goes past a maximum, and says what it really added", async () => {
    const { cookie, farmId } = await farmer({ "scrambled-eggs": 1 }, { energy: 980, health: 10 });
    expect(await json(await eat(cookie))).toMatchObject({ health: 0, energy: 20 });
    expect(await statsOf(farmId)).toEqual({ energy: 1000, health: 10 });
    expect(await bag(farmId)).toEqual({});
  });

  it("two taps at once with one left eat once", async () => {
    const { cookie, farmId } = await farmer({ "scrambled-eggs": 1 });
    const answers = await Promise.all([0, 1].map(() => eat(cookie)));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await statsOf(farmId)).toEqual({ energy: 500 + EGGS.energy, health: 5 + EGGS.health });
  });
});

describe("COOK-5, COOK-6: refusals change nothing", () => {
  it("full, none left, not food, no character", async () => {
    const { cookie, farmId } = await farmer({ "scrambled-eggs": 1, egg: 1 }, { energy: 1000, health: 10 });
    expect((await json(await eat(cookie))).error.code).toBe("not_hungry");
    expect((await eat(cookie, "egg")).status).toBe(400);
    expect((await eat(cookie, "toString")).status).toBe(400);
    expect(await bag(farmId)).toEqual({ "scrambled-eggs": 1, egg: 1 });
    expect((await json(await eat((await farmer({})).cookie))).error.code).toBe("not_enough");
    expect((await eat(await signedInFarm())).status).toBe(404);
  });

  it("Coffee with full energy is refused, even when hurt; food that heals isn't", async () => {
    const { cookie, farmId } = await farmer({ coffee: 1, "cooked-fish": 1 }, { energy: 1000, health: 5 });
    expect((await json(await eat(cookie, "coffee"))).error).toEqual({ code: "not_hungry", message: "Your energy is full." });
    expect((await eat(cookie, "cooked-fish")).status).toBe(200);
    expect(await bag(farmId)).toEqual({ coffee: 1 });
  });

  it("in a battle, the Bag can't be used to eat", async () => {
    const { cookie, farmId } = await farmer({ "scrambled-eggs": 1 });
    await env.DB.prepare("insert into battles (id, farm_id, enemy, place_id, enemy_hp, enemy_hp_max, turn, status, created_at, updated_at) values (?, ?, 'sasquatch', 'blossomwood-grove', 6, 6, 0, 'active', 0, 0)").bind(`meal-${farmId}`, farmId).run();
    expect((await json(await eat(cookie))).error.code).toBe("in_battle");
    expect(await bag(farmId)).toEqual({ "scrambled-eggs": 1 });
  });
});
