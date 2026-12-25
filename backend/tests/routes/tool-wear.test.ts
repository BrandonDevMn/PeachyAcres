import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import type { OwnedTool } from "../../src/shared/tools";
import { NOW, call, picks, putInBattle, signedInFarm } from "../helpers/session";

// Covers docs/design/skills.md SKILL-11 to SKILL-14: tools wear out, break, and the player picks one.

const miss = createApp(() => NOW, picks(0)); // every roll fails, no monsters
let made = 0;
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Json;

async function player(items: Record<string, number>, { energy = 1000, day = 5 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  const name = `WornWren${100 + ++made}`;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, plots, barns, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, 2, 1, 1)",
  )
    .bind(farmId, name, name.toLowerCase(), NOW, energy, day)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  return { cookie, farmId };
}
/** A used tool of theirs (the stack is already in the Bag), in use unless said otherwise. */
async function used(farmId: string, itemId: string, usesLeft: number, kind: string | null = itemId) {
  const id = crypto.randomUUID();
  await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values (?, ?, ?, ?)").bind(id, farmId, itemId, usesLeft).run();
  if (kind) await env.DB.prepare("insert or replace into tool_picks (farm_id, kind, item_id, tool_id) values (?, ?, ?, ?)").bind(farmId, kind, itemId, id).run();
  return id;
}
const toolsOf = async (cookie: string) => (await json(await call(miss, "GET", "/api/v1/me/inventory", cookie))).tools as OwnedTool[];
const bag = async (farmId: string) =>
  Object.fromEntries((await env.DB.prepare("select item_id as i, quantity as q from inventory where farm_id = ?").bind(farmId).all<{ i: string; q: number }>()).results.map((r) => [r.i, r.q]));
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;
const rowsLeft = async (farmId: string) => (await env.DB.prepare("select uses_left as n from tools where farm_id = ? order by 1").bind(farmId).all<{ n: number }>()).results.map((r) => r.n);
async function bearing(farmId: string, slots: number[]) {
  for (const slot of slots)
    await env.DB.prepare(`insert into ${slot > 10 ? "plot_slots" : "field_slots"} (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, ?, 'strawberry', 0, 10, 4)`).bind(farmId, slot).run();
}
async function dry(farmId: string, slots: number[]) {
  for (const slot of slots)
    await env.DB.prepare(`insert into ${slot > 10 ? "plot_slots" : "field_slots"} (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, ?, 'strawberry', 0, 2, 4)`).bind(farmId, slot).run();
}
async function cows(farmId: string, n: number) {
  for (let stall = 1; stall <= n; stall++) await env.DB.prepare("insert into cows (id, farm_id, barn, stall, name, created_at) values (?, ?, 1, ?, 'Bessie', 0)").bind(crypto.randomUUID(), farmId, stall).run();
}
const GO = {
  "fishing-pole": ["/api/v1/me/fishing/casts", { spotId: "puddlewick-pond" }],
  pickaxe: ["/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }],
  axe: ["/api/v1/me/foraging/forages", { woodlandId: "blossomwood-grove" }],
} as const;
const go = (cookie: string, kind: keyof typeof GO, app = miss) => call(app, "POST", GO[kind][0], cookie, GO[kind][1]);

describe("SKILL-11, SKILL-12: gathering wears the tool, and the last use breaks it", () => {
  it.each(["fishing-pole", "pickaxe", "axe"] as const)("%s: a miss takes 1; the last go still counts, then it's gone and nothing is in use", async (kind) => {
    const { cookie, farmId } = await player({ [kind]: 1, [`iron-${kind}`]: 1, trout: 3 });
    await used(farmId, `iron-${kind}`, 2, kind);
    expect((await json(await go(cookie, kind))).tools[0]).toMatchObject({ itemId: `iron-${kind}`, usesLeft: 1, inUse: true });
    const last = await json(await go(cookie, kind, createApp(() => NOW, (sides) => (sides === 100 ? 99 : 0))));
    expect((last.find ?? last.catch).quantity).toBe(1);
    expect(last.broke).toBe(`iron-${kind}`);
    expect(last.tools).toEqual([{ itemId: kind, id: null, usesLeft: 100, count: 1, inUse: false }]);
    expect(await bag(farmId)).toMatchObject({ [kind]: 1 });
    expect((await bag(farmId))[`iron-${kind}`]).toBeUndefined();
    expect(await energyOf(farmId)).toBe(900);
    // SKILL-13: others in the Bag, none picked.
    const res = await go(cookie, kind);
    expect(res.status).toBe(409);
    expect((await json(res)).error.code).toBe("no_tool_picked");
    expect(await energyOf(farmId)).toBe(900);
  });

  it("a refused go doesn't wear it", async () => {
    const { cookie, farmId } = await player({ pickaxe: 1 });
    await go(cookie, "pickaxe");
    await putInBattle(farmId);
    expect((await go(cookie, "pickaxe")).status).toBe(409);
    expect(await rowsLeft(farmId)).toEqual([99]);
  });

  it("five at once with one use left: one go, one energy cost, and one tool gone", async () => {
    const { cookie, farmId } = await player({ pickaxe: 2 });
    await used(farmId, "pickaxe", 1);
    const answers = await Promise.all(Array.from({ length: 5 }, () => go(cookie, "pickaxe")));
    expect(answers.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await energyOf(farmId)).toBe(940);
    expect([await bag(farmId), await rowsLeft(farmId)]).toEqual([{ pickaxe: 1 }, []]);
  });

  it("five at once with a new tool use the same one", async () => {
    const { cookie, farmId } = await player({ pickaxe: 3 });
    await Promise.all(Array.from({ length: 5 }, () => go(cookie, "pickaxe")));
    expect(await rowsLeft(farmId)).toEqual([95]);
  });
});

describe("SKILL-13: picking which one is in use", () => {
  const pick = (cookie: string, itemId: unknown, toolId: unknown = null) => call(miss, "POST", "/api/v1/me/tools/picks", cookie, { itemId, toolId });

  it("any they own, a worse one too; it's remembered, and a go uses it", async () => {
    const { cookie, farmId } = await player({ axe: 1, "diamond-axe": 2 });
    const body = await json(await pick(cookie, "axe"));
    expect(body.tools.find((t: OwnedTool) => t.inUse).itemId).toBe("axe");
    await go(cookie, "axe");
    expect(await energyOf(farmId)).toBe(940); // the Wooden one's 60, not the Diamond's 40
    expect((await toolsOf(cookie)).filter((t) => t.inUse)).toMatchObject([{ itemId: "axe", usesLeft: 99 }]);
  });

  it("between two of the same tier", async () => {
    const { cookie, farmId } = await player({ axe: 3 });
    const old = await used(farmId, "axe", 7);
    await pick(cookie, "axe", null);
    await go(cookie, "axe");
    expect(await rowsLeft(farmId)).toEqual([7, 99]);
    await pick(cookie, "axe", old);
    await go(cookie, "axe");
    expect(await rowsLeft(farmId)).toEqual([6, 99]);
  });

  it("not one they don't have, and not nonsense", async () => {
    const { cookie } = await player({ axe: 1 });
    expect((await pick(cookie, "stone-axe")).status).toBe(404);
    expect((await pick(cookie, "axe", "someone-elses")).status).toBe(404);
    expect((await pick(cookie, "trout")).status).toBe(400);
    expect((await pick(cookie, 5)).status).toBe(400);
    expect((await pick(cookie, "axe", 5)).status).toBe(400);
    expect((await call(miss, "POST", "/api/v1/me/tools/picks", cookie, "{nope")).status).toBe(400);
  });

  it("the first one bought is in use and stays so after a better one is bought; so is the next after the last one broke", async () => {
    const { cookie, farmId } = await player({ gold: 1500 });
    const buy = (itemId: string) => call(miss, "POST", "/api/v1/me/rocky/purchases", cookie, { itemId });
    expect((await json(await buy("pickaxe"))).tools).toMatchObject([{ itemId: "pickaxe", inUse: true }]);
    expect((await json(await buy("iron-pickaxe"))).tools).toMatchObject([{ itemId: "iron-pickaxe", inUse: false }, { itemId: "pickaxe", inUse: true }]);
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'iron-pickaxe'").bind(farmId).run();
    await used(farmId, "pickaxe", 1);
    await go(cookie, "pickaxe");
    expect(await toolsOf(cookie)).toEqual([]);
    expect((await json(await buy("pickaxe"))).tools).toMatchObject([{ itemId: "pickaxe", usesLeft: 100, inUse: true }]);
  });
});

describe("SKILL-14: farm-wide work takes 1 each and stops when the tool breaks", () => {
  it("Water all: 4 uses left, 10 crops", async () => {
    const { cookie, farmId } = await player({ "diamond-watering-can": 1 });
    await used(farmId, "diamond-watering-can", 4, "watering-can");
    await dry(farmId, [1, 2, 3, 4, 5, 6, 7, 8, 11, 12]);
    const body = await json(await call(miss, "POST", "/api/v1/me/field/all", cookie, { action: "water" }));
    expect(body).toMatchObject({ slots: 4, broke: "diamond-watering-can", tools: [], stats: { energy: { current: 984 } } });
    expect(body.plots.map((p: { thirsty: number }) => p.thirsty)).toEqual([4, 2]);
  });

  it("SKILL-18: with Unbreaking 3 a can with 1 use's worth waters 4", async () => {
    const { cookie, farmId } = await player({ "diamond-watering-can": 1 });
    await used(farmId, "diamond-watering-can", 1, "watering-can");
    await env.DB.prepare("update tools set rune = 'unbreaking-3' where farm_id = ?").bind(farmId).run();
    await dry(farmId, [1, 2, 3, 4, 5, 6]);
    expect(await json(await call(miss, "POST", "/api/v1/me/field/all", cookie, { action: "water" }))).toMatchObject({ slots: 4, broke: "diamond-watering-can", tools: [] });
  });

  it("one plot's watering, and one slot's", async () => {
    const { cookie, farmId } = await player({ "diamond-watering-can": 1 });
    await used(farmId, "diamond-watering-can", 4, "watering-can");
    await dry(farmId, [1, 2, 3, 4, 5, 6]);
    expect((await json(await call(miss, "POST", "/api/v1/me/field/waterings", cookie, { slot: 6 }))).tools[0].usesLeft).toBe(3);
    expect(await json(await call(miss, "POST", "/api/v1/me/field/waterings", cookie, {}))).toMatchObject({ watered: 3, broke: "diamond-watering-can" });
  });

  it("FARM-8: a fruit costs nothing beyond its watering: 6 energy and 1 use a plant", async () => {
    const { cookie, farmId } = await player({ "watering-can": 1 });
    await used(farmId, "watering-can", 3);
    await bearing(farmId, [1, 2, 3, 11]);
    await env.DB.prepare("update characters set day_count = 5 where farm_id = ?").bind(farmId).run();
    const hit = createApp(() => NOW, () => 99);
    expect(await json(await call(hit, "POST", "/api/v1/me/field/waterings", cookie, { slot: 3 }))).toMatchObject({ stats: { energy: { current: 994 } }, tools: [{ usesLeft: 2 }], fruit: [{ quantity: 1 }] });
    expect(await json(await call(hit, "POST", "/api/v1/me/field/all", cookie, { action: "water" }))).toMatchObject({ slots: 2, crops: 2, broke: "watering-can", stats: { energy: { current: 982 } } });
    expect(await bag(farmId)).toEqual({ strawberry: 3 });
  });

  it("FARM-5, SKILL-14: planting wears the can too; Plant all stops at its last use, and it breaks", async () => {
    const { cookie, farmId } = await player({ "watering-can": 1, "strawberry-seeds": 9 });
    await used(farmId, "watering-can", 4);
    expect(await json(await call(miss, "POST", "/api/v1/me/field/plantings", cookie, { slot: 3 }))).toMatchObject({ stats: { energy: { current: 994 } }, tools: [{ usesLeft: 3 }] });
    expect(await json(await call(miss, "POST", "/api/v1/me/field/all", cookie, { action: "plant" }))).toMatchObject({ slots: 3, broke: "watering-can", stats: { energy: { current: 976 } } });
    expect(await bag(farmId)).toEqual({ "strawberry-seeds": 5 });
    // The last use, twice at once: one crop, and the can is gone.
    const last = await player({ "watering-can": 1, "strawberry-seeds": 9 });
    await used(last.farmId, "watering-can", 1);
    const both = await Promise.all([1, 2].map((slot) => call(miss, "POST", "/api/v1/me/field/plantings", last.cookie, { slot })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await bag(last.farmId)).toEqual({ "strawberry-seeds": 8 });
  });

  it("FARM-6: watering is refused without a can, without energy, or with none picked", async () => {
    const water = async (cookie: string) => (await json(await call(miss, "POST", "/api/v1/me/field/waterings", cookie, { slot: 1 }))).error;
    const none = await player({});
    const tired = await player({ "watering-can": 1 }, { energy: 0 });
    const unpicked = await player({ "watering-can": 1 });
    await env.DB.prepare("insert into tool_picks (farm_id, kind) values (?, 'watering-can')").bind(unpicked.farmId).run();
    for (const p of [none, tired, unpicked]) await bearing(p.farmId, [1]);
    expect((await water(none.cookie)).code).toBe("no_watering_can");
    expect(await water(tired.cookie)).toEqual({ code: "too_tired", message: "Too tired to water." });
    expect(await water(unpicked.cookie)).toEqual({ code: "no_tool_picked", message: "Pick a watering can to use." });
    for (const action of ["water"]) expect((await json(await call(miss, "POST", "/api/v1/me/field/all", unpicked.cookie, { action }))).error.code).toBe("no_tool_picked");
  });

  it("ANIMAL-8: Milk all, and one cow", async () => {
    const { cookie, farmId } = await player({ "milk-pail": 1 });
    await used(farmId, "milk-pail", 3);
    await cows(farmId, 4);
    const id = (await env.DB.prepare("select id from cows where farm_id = ? and stall = 4").bind(farmId).first<{ id: string }>())!.id;
    expect((await json(await call(miss, "POST", "/api/v1/me/cows/milkings", cookie, { cowId: id }))).tools[0].usesLeft).toBe(2);
    const body = await json(await call(miss, "POST", "/api/v1/me/cows/milkings", cookie, { barn: 1 }));
    expect([body.milked.length, body.broke, await energyOf(farmId)]).toEqual([2, "milk-pail", 820]);
  });

  it("DOG-5, DOG-8: Send all stops when the pail breaks", async () => {
    const { cookie, farmId } = await player({ "milk-pail": 1 });
    await used(farmId, "milk-pail", 1);
    await env.DB.prepare("update characters set dog_beds = 2 where farm_id = ?").bind(farmId).run();
    for (const bed of [1, 2]) await env.DB.prepare("insert into dogs (id, farm_id, bed, name, coat, created_at) values (?, ?, ?, 'Maple', 'ruby', 0)").bind(crypto.randomUUID(), farmId, bed).run();
    const body = await json(await call(miss, "POST", "/api/v1/me/dogs/adventures", cookie, { all: true }));
    expect([body.adventures.length, body.broke, await energyOf(farmId)]).toEqual([1, "milk-pail", 940]);
  });
});

describe("SKILL-11, COMBAT-6: Swords in a battle", () => {
  async function fight(items: Record<string, number>, ...dice: number[]) {
    const app = createApp(() => NOW, picks(0), undefined, picks(...dice));
    const p = await player({ pickaxe: 1, ...items });
    const battle = await putInBattle(p.farmId);
    let n = 0;
    const turn = (action: string) => call(app, "POST", "/api/v1/me/battle/turns", p.cookie, { battleId: battle.id, turn: n, requestId: `r${n++}`, action });
    return { ...p, turn, battle, app };
  }

  it("each Attack takes 1, Run none; another can be picked after one breaks, with no turn used", async () => {
    const f = await fight({ sword: 1, "stone-sword": 1 }, 0, 0, 3, 0);
    await used(f.farmId, "sword", 1);
    const last = await json(await f.turn("attack")); // 2, and it's the last use
    expect([last.broke, last.battle.status, last.stats.energy.current]).toEqual(["sword", "active", 940]);
    const refused = await call(f.app, "POST", "/api/v1/me/battle/turns", f.cookie, { battleId: f.battle.id, turn: 1, requestId: "x", action: "attack" });
    expect((await json(refused)).error).toEqual({ code: "no_tool_picked", message: "Pick a sword to use." });
    await call(f.app, "POST", "/api/v1/me/tools/picks", f.cookie, { itemId: "stone-sword", toolId: null });
    const hit = await json(await f.turn("attack")); // d4 of 4 + 2 beats what's left
    expect([hit.battle.turn, hit.battle.status, hit.stats.energy.current]).toEqual([2, "won", 880]);
    expect(hit.tools.filter((t: OwnedTool) => t.itemId !== "pickaxe")).toMatchObject([{ itemId: "stone-sword", usesLeft: 149, inUse: true }]);
  });

  it("Run wears nothing", async () => {
    const f = await fight({ sword: 1 }, 0);
    await used(f.farmId, "sword", 2);
    expect((await json(await f.turn("run"))).tools.find((t: OwnedTool) => t.itemId === "sword").usesLeft).toBe(2);
  });

  it("the same turn sent twice wears it once", async () => {
    const f = await fight({ sword: 1 }, 0, 0);
    const send = () => call(f.app, "POST", "/api/v1/me/battle/turns", f.cookie, { battleId: f.battle.id, turn: 0, requestId: "same", action: "attack" });
    await send();
    expect((await json(await send())).tools.find((t: OwnedTool) => t.itemId === "sword").usesLeft).toBe(99);
  });

  it("Run without a Sword wears nothing", async () => {
    const f = await fight({}, 99);
    const body = await json(await f.turn("run"));
    expect([body.battle.status, body.broke]).toEqual(["fled", undefined]);
  });
});

describe("ADMIN-4: tools an admin adds and removes", () => {
  it("added ones are new and the first is in use; the most used go first", async () => {
    const boss = await player({});
    await env.DB.prepare("insert into admins (farm_id, created_at) values (?, 0)").bind(boss.farmId).run();
    const p = await player({});
    const change = (n: number) => call(miss, "POST", `/api/v1/admin/players/${p.farmId}/items`, boss.cookie, { itemId: "axe", change: n });
    expect((await change(3)).status).toBe(200);
    expect(await toolsOf(p.cookie)).toEqual([
      { itemId: "axe", id: null, usesLeft: 100, count: 1, inUse: true },
      { itemId: "axe", id: null, usesLeft: 100, count: 2, inUse: false },
    ]);
    await used(p.farmId, "axe", 50, null);
    await used(p.farmId, "axe", 20);
    await change(-1);
    expect((await toolsOf(p.cookie)).map((t) => [t.usesLeft, t.count, t.inUse])).toEqual([[50, 1, false], [100, 1, false]]);
  });
});
