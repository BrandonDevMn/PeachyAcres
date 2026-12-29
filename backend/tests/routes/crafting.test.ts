import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { toolInfo } from "../../src/shared/tools";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/crafting.md (server side), and a job Timber left behind (docs/design/news-board.md).

const app = createApp(() => NOW, () => 0);
const BENCH = "/api/v1/me/workbench";
const CRAFTS = `${BENCH}/crafts`;
const COST = balance.crafting.workbenchCost;
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function crafter(items: Record<string, number>, { energy = 1000, bench = true } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, 0, 1)")
    .bind(farmId, `Crafter ${++players}`, `crafter ${players}`, NOW, energy)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  if (bench) await env.DB.prepare("insert into workbenches (farm_id, id, built_at) values (?, 'b', 0)").bind(farmId).run();
  return { cookie, farmId };
}
async function bag(farmId: string) {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
}
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;

describe("CRAFT-1, CRAFT-2: Walter builds a workbench", () => {
  it("takes the wood, stone and Peachies, once, even with two taps at once", async () => {
    const { cookie, farmId } = await crafter({ "oak-wood": 60, stone: 60, gold: 60 }, { bench: false });
    expect(await json(await call(app, "GET", BENCH, cookie))).toMatchObject({ built: false, cost: COST });
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", BENCH, cookie)));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await bag(farmId)).toEqual({ "oak-wood": 60 - COST["oak-wood"], stone: 60 - COST.stone, gold: 60 - COST.gold });
    expect((await json(await call(app, "GET", BENCH, cookie))).built).toBe(true);
    expect((await json(await call(app, "POST", BENCH, cookie))).error.code).toBe("already_have");
  });

  it("short of anything: says what's missing and takes nothing; no character is 404", async () => {
    const { cookie, farmId } = await crafter({ "oak-wood": 25, stone: 20 }, { bench: false });
    const res = await call(app, "POST", BENCH, cookie);
    expect(res.status).toBe(409);
    expect((await json(res)).error).toEqual({ code: "not_enough", message: "You need 5 more Stone, 25 more Peachies." });
    expect(await bag(farmId)).toEqual({ "oak-wood": 25, stone: 20 });
    expect((await call(app, "POST", BENCH, await signedInFarm())).status).toBe(404);
  });
});

/** What a tier is made of. */
const metal = (tier: string) => (tier === "diamond" ? tier : `${tier}-ingot`);
const MADE = ["stone", "copper", "iron", "gold", "diamond", "darksteel", "mythreal", "adamantine", "necronium"];

describe("CRAFT-8: ingredients for alchemy and magic", () => {
  it("a Glass makes a Glass Bottle and a Wood Planks makes Paper, for a craft's energy", async () => {
    expect(balance.crafting.recipes["glass-bottle"]).toEqual({ glass: 1 });
    expect(balance.crafting.recipes.paper).toEqual({ "wood-planks": 1 });
    const { cookie, farmId } = await crafter({ glass: 1, "wood-planks": 1 });
    for (const itemId of ["glass-bottle", "paper"]) expect((await call(app, "POST", CRAFTS, cookie, { itemId })).status).toBe(200);
    expect(await bag(farmId)).toEqual({ "glass-bottle": 1, paper: 1 });
    expect((await json(await call(app, "POST", CRAFTS, cookie, { itemId: "paper" }))).error).toEqual({ code: "not_enough", message: "You need 1 more Wood Planks." });
  });
});

describe("CRAFT-9: sawing planks", () => {
  const saw = (cookie: string, more: object) => call(app, "POST", CRAFTS, cookie, { itemId: "wood-planks", ...more });

  it.each(["oak-wood", "maple-wood", "willow-wood", "cherry-wood"])("%s: 1 plank each, many at once, for no energy, even with none left", async (wood) => {
    const { cookie, farmId } = await crafter({ [wood]: 150, stone: 1 });
    await env.DB.prepare("update characters set energy = 0 where farm_id = ?").bind(farmId).run();
    const body = await json(await saw(cookie, { with: wood, quantity: 149 }));
    expect(body.stats.energy.current).toBe(0);
    expect(await bag(farmId)).toEqual({ [wood]: 1, "wood-planks": 149, stone: 1 });
    await saw(cookie, { with: wood });
    expect(await bag(farmId)).toEqual({ "wood-planks": 150, stone: 1 });
  });

  it("the page is told: no energy, any wood, and the most at once", async () => {
    const { cookie } = await crafter({});
    const { recipes } = await json(await call(app, "GET", BENCH, cookie));
    expect(recipes[0]).toEqual({ itemId: "wood-planks", needs: { "oak-wood": 1 }, energy: 0, swap: { item: "oak-wood", for: ["oak-wood", "maple-wood", "willow-wood", "cherry-wood"] }, most: 9999 });
  });

  it("refused: more than there is, something that isn't wood, a bad number, and several of anything else", async () => {
    const items = { "oak-wood": 5, stone: 20, "wood-planks": 20, "maple-wood": 5 };
    const { cookie, farmId } = await crafter(items);
    expect((await json(await saw(cookie, { quantity: 6 }))).error).toEqual({ code: "not_enough", message: "You need 1 more Oak Wood." });
    for (const more of [{ with: "stone" }, { with: { "oak-wood": 1, "maple-wood": 1 }, quantity: 2 }, { quantity: 0 }, { quantity: 1.5 }, { quantity: "2" }, { quantity: 10000 }]) expect((await saw(cookie, more)).status, JSON.stringify(more)).toBe(400);
    expect((await call(app, "POST", CRAFTS, cookie, { itemId: "stone-axe", quantity: 2 })).status).toBe(400);
    expect(await bag(farmId)).toEqual(items);
  });

  it("two taps at once never saw more than there is", async () => {
    const { cookie, farmId } = await crafter({ "oak-wood": 10 });
    const answers = await Promise.all([0, 1].map(() => saw(cookie, { quantity: 7 })));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await bag(farmId)).toEqual({ "oak-wood": 3, "wood-planks": 7 });
  });
});

describe("CRAFT-10: everything takes planks but the workbench", () => {
  it("no other recipe or building takes Oak Wood", () => {
    const { workbenchCost, recipes } = balance.crafting;
    const { "wood-planks": _sawn, ...others } = recipes;
    expect(workbenchCost).toHaveProperty("oak-wood");
    const B = balance;
    const costs = [...Object.values(others), B.kitchen.cost, ...Object.values(B.smelting.recipes), ...Object.values(B.creamery.recipes), B.magic.cost, ...Object.values(B.magic.recipes), B.aquarium.cost, B.bonfire.cost];
    for (const cost of costs) expect(cost).not.toHaveProperty("oak-wood");
  });
});

describe("CRAFT-3, CRAFT-4, CRAFT-5: the recipes", () => {
  it.each(Object.entries(balance.crafting.recipes).filter(([id]) => id !== "wood-planks"))("%s", async (itemId, needs) => {
    const { cookie, farmId } = await crafter({ ...needs, "wood-planks": 10 });
    const res = await call(app, "POST", CRAFTS, cookie, { itemId });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(await bag(farmId)).toEqual({ "wood-planks": 10 - ((needs as Record<string, number>)["wood-planks"] ?? 0), [itemId]: 1 });
    expect(body.stats.energy.current).toBe(1000 - balance.crafting.energy);
    // New, at full durability, and in use as the only one of its kind.
    expect(body.tools).toEqual(!toolInfo(itemId) ? [] : [{ itemId, id: null, usesLeft: toolInfo(itemId)!.durability, count: 1, inUse: true }]);
  });

  it("are the six tools in every tier but Trusty, and a tool already in use stays in use", async () => {
    const { cookie, farmId } = await crafter({ "wood-planks": 4, stone: 6, pickaxe: 1 });
    const all = (await json(await call(app, "GET", BENCH, cookie))).recipes as { itemId: string; needs: Record<string, number> }[];
    const every = all.filter((r) => !["wood-planks", "diamond", "glass-bottle", "paper"].includes(r.itemId)); // CRAFT-7 to CRAFT-9
    const recipes = every.filter((r) => toolInfo(r.itemId)!.kind !== "armor");
    // Armor takes 6 of its material and nothing else.
    expect(every.filter((r) => !recipes.includes(r)).map((r) => [toolInfo(r.itemId)!.tier, r.needs])).toEqual(MADE.map((t) => [t, { [t === "stone" ? t : metal(t)]: 6 }]));
    expect(recipes.map((r: { itemId: string }) => toolInfo(r.itemId)!.kind)).toEqual(MADE.flatMap(() => ["fishing-pole", "pickaxe", "axe", "watering-can", "sword", "milk-pail"]));
    expect(recipes.map((r: { itemId: string }) => toolInfo(r.itemId)!.tier)).toEqual(MADE.flatMap((t) => Array(6).fill(t)));
    for (const tier of MADE.slice(1)) for (const r of recipes.filter((x: { itemId: string }) => x.itemId.startsWith(`${tier}-`))) {
      const same = recipes.find((x: { itemId: string }) => x.itemId === r.itemId.replace(tier, "stone"));
      expect(r.needs).toEqual({ "wood-planks": same!.needs["wood-planks"], [metal(tier)]: same!.needs.stone }); // as the Stone one, with ingots
    }
    await call(app, "POST", "/api/v1/me/tools/picks", cookie, { itemId: "pickaxe", toolId: null });
    await call(app, "POST", CRAFTS, cookie, { itemId: "stone-pickaxe" });
    const { tools } = await json(await call(app, "POST", CRAFTS, cookie, { itemId: "stone-pickaxe" }));
    expect(tools.find((t: { inUse: boolean }) => t.inUse).itemId).toBe("pickaxe");
    expect(await bag(farmId)).toEqual({ pickaxe: 1, "stone-pickaxe": 2 });
  });

  it("two taps at once never spend what isn't there", async () => {
    const { cookie, farmId } = await crafter({ "wood-planks": 2, stone: 3 });
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", CRAFTS, cookie, { itemId: "stone-axe" })));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await bag(farmId)).toEqual({ "stone-axe": 1 });
    expect(await energyOf(farmId)).toBe(900);
  });
});

describe("CRAFT-7: cutting a Diamond", () => {
  it("1 Uncut Diamond and the workbench's energy, every time; not without both; TOWN-10: Rocky buys it for less than an uncut one", async () => {
    const { cookie, farmId } = await crafter({ "uncut-diamond": 1 });
    const body = await json(await call(app, "POST", CRAFTS, cookie, { itemId: "diamond" }));
    expect(body.stats.energy.current).toBe(900);
    expect(await bag(farmId)).toEqual({ diamond: 1 });
    expect((await json(await call(app, "POST", CRAFTS, cookie, { itemId: "diamond" }))).error).toEqual({ code: "not_enough", message: "You need 1 more Uncut Diamond." });
    expect((await call(app, "POST", "/api/v1/me/rocky/sales", cookie, { itemId: "diamond", quantity: 1 })).status).toBe(200);
    expect(await bag(farmId)).toEqual({ gold: 12 });
  });
});

describe("CRAFT-6: refusals change nothing", () => {
  it.each([
    ["no workbench", { "wood-planks": 9, stone: 9 }, { bench: false }, "stone-axe", 409, "no_workbench"],
    ["too few materials", { "wood-planks": 9, stone: 2 }, {}, "stone-axe", 409, "not_enough"],
    ["too tired", { "wood-planks": 9, stone: 9 }, { energy: 90 }, "stone-axe", 409, "too_tired"],
    ["not a recipe", { "wood-planks": 9, stone: 9 }, {}, "wooden-axe", 400, "bad_request"],
  ] as const)("%s", async (_name, items, options, itemId, status, code) => {
    const { cookie, farmId } = await crafter(items, options);
    const res = await call(app, "POST", CRAFTS, cookie, { itemId });
    expect(res.status).toBe(status);
    expect((await json(res)).error.code).toBe(code);
    expect(await bag(farmId)).toEqual(items);
  });

  it("a body that isn't JSON", async () => {
    const { cookie } = await crafter({});
    expect((await call(app, "POST", CRAFTS, cookie, "nope")).status).toBe(400);
  });
});

describe("NEWS-2, NEWS-6: a job Timber posted before he left", () => {
  it("is Walter's, and earns a heart with him; Timber's own hearts are gone", async () => {
    const { cookie, farmId } = await crafter({ "oak-wood": 10 });
    await env.DB.batch([
      env.DB.prepare("insert into job_boards (farm_id, filled_day, posted) values (?, 0, 3)").bind(farmId),
      env.DB.prepare("insert into jobs (id, farm_id, number, person, item_id, quantity, pay, posted_day) values (?, ?, 0, 'timber', 'oak-wood', 10, 40, 0)").bind(`old-${farmId}`, farmId),
      env.DB.prepare("insert into town_hearts (farm_id, person, hearts) values (?, 'timber', 7)").bind(farmId),
    ]);
    const board = await json(await call(app, "GET", "/api/v1/me/jobs", cookie));
    expect(board.jobs.map((j: { person: string }) => j.person)).toEqual(["walter"]);
    const done = await json(await call(app, "POST", "/api/v1/me/jobs/deliveries", cookie, { jobId: `old-${farmId}` }));
    expect(done.hearts.find((h: { person: string }) => h.person === "walter").hearts).toBe(0.25);
    expect(done.hearts.some((h: { person: string }) => h.person === "timber")).toBe(false);
  });
});
