import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/gathering.md (server side). Everyone starts in Spring,
// so the open tunnel is Sproutstone.

const SWINGS = "/api/v1/me/mining/swings";
const SWING = { tunnelId: "sproutstone-tunnel" };
let miners = 0;

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

/** Dice as the player would see them: the d100, then on a find a d100 for each open find but the first. */
const rolling = (...dice: number[]) => createApp(() => NOW, picks(...dice.map((r) => r - 1)));

async function miner(app: ReturnType<typeof createApp>) {
  const cookie = await signedInFarm();
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `CozyOtter${500 + ++miners}`, iconId: "fox" })).status).toBe(201);
  const farmId = await farmIdOf(cookie);
  // docs/design/town.md: nobody starts with a pickaxe any more; this miner has one.
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'pickaxe', 1)").bind(farmId).run();
  return { cookie, farmId };
}

async function state(farmId: string) {
  const c = await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>();
  const rows = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? and item_id in ('stone', 'bloomstone')").bind(farmId).all<{ item_id: string; quantity: number }>();
  return { energy: c!.energy, ...Object.fromEntries(rows.results.map((r) => [r.item_id, r.quantity])) };
}

describe("GATHER-3: the miner's Pickaxe", () => {
  it("comes from Rocky now; these tests give it themselves", async () => {
    const app = rolling(1);
    const { cookie } = await miner(app);
    const inv = (await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()) as { items: unknown };
    expect(inv.items).toEqual([{ itemId: "pickaxe", quantity: 1 }]);
  });
});

describe("GATHER-6: a swing takes its energy and adds the find", () => {
  it("d100 74: Stone", async () => {
    const app = rolling(74);
    const { cookie, farmId } = await miner(app);
    const res = await call(app, "POST", SWINGS, cookie, SWING);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      roll: 74,
      d10: null, // GATHER-7: kept for old pages
      d6: null,
      find: { itemId: "stone", quantity: 1 },
      finds: [{ itemId: "stone", quantity: 1 }],
      stats: { energy: { current: 940, max: 1000 }, health: { current: 10, max: 10 } },
      skill: { skill: "mining", level: 1, xp: 10, xpToNext: 100, chance: 55, leveledUp: false }, // docs/design/skills.md
      characterLevel: { level: 1, leveledUp: false }, // docs/design/player.md
      stage: { skill: "mining", world: 1, stage: 1, catches: 1, needed: 10, movedUp: false }, // docs/design/stages.md
      tools: [{ itemId: "pickaxe", id: expect.any(String), usesLeft: 99, count: 1, inUse: true }], // docs/design/skills.md
    });
    expect(await state(farmId)).toEqual({ energy: 940, stone: 1 });
  });

  it("GATHER-10: at 81 one hit can find everything, saved together as one catch; back at 01 only Stone", async () => {
    const app = rolling(100, 61, 76, 81, 79, 81, 83, 85, 87, 89, 91, 100, 20);
    const { cookie, farmId } = await miner(app);
    const every = ["stone", "coal", "copper-ore", "sand", "iron-ore", "gold-ore", "uncut-diamond", "darksteel-ore", "mythreal-ore", "adamantine-ore", "necronium-ore"];
    await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'mining', 0, 800)").bind(farmId).run();
    await env.DB.prepare("insert into mine_bosses (farm_id, cleared) values (?, 80)").bind(farmId).run(); // docs/design/mine-bosses.md
    const all = (await (await call(app, "POST", SWINGS, cookie, SWING)).json()) as { find: unknown; finds: { itemId: string }[]; stage: unknown };
    expect(all.finds.map((f) => f.itemId)).toEqual(every);
    expect(all.find).toEqual({ itemId: "stone", quantity: 1 });
    expect(all.stage).toMatchObject({ world: 9, stage: 1, catches: 1 }); // STAGE-2
    const back = (await (await call(app, "POST", SWINGS, cookie, { ...SWING, stage: { world: 1, stage: 1 } })).json()) as { finds: unknown };
    expect(back.finds).toEqual([{ itemId: "stone", quantity: 1 }]);
    expect(await (await call(app, "POST", SWINGS, cookie, { ...SWING, stage: { world: 1, stage: 1 } })).json()).toMatchObject({ roll: 20, d10: null, d6: null, find: null, finds: [] });
    const rows = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? order by item_id").bind(farmId).all<{ item_id: string; quantity: number }>();
    expect(Object.fromEntries(rows.results.filter((r) => r.item_id !== "pickaxe").map((r) => [r.item_id, r.quantity]))).toEqual({ ...Object.fromEntries(every.map((id) => [id, 1])), stone: 2 });
    expect((await state(farmId)).energy).toBe(820);
  });
});

describe("GATHER-2: what stops a swing, nothing changes", () => {
  it("GATHER-1, GATHER-7: any tunnel an old page asks for is the open one, in any season", async () => {
    const app = rolling(99);
    const { cookie, farmId } = await miner(app);
    expect((await call(app, "POST", SWINGS, cookie, { tunnelId: "shiverrock-tunnel" })).status).toBe(200);
    await env.DB.prepare("update characters set day_count = 95 where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", SWINGS, cookie, SWING)).status).toBe(200);
    expect(await state(farmId)).toEqual({ energy: 880, stone: 2 });
  });

  it("no pickaxe: 409 no_pickaxe (checked before energy)", async () => {
    const app = rolling(99, 6);
    const { cookie, farmId } = await miner(app);
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'pickaxe'").bind(farmId).run();
    await env.DB.prepare("update characters set energy = 0 where farm_id = ?").bind(farmId).run();
    const res = await call(app, "POST", SWINGS, cookie, SWING);
    expect(await res.json()).toEqual({ error: { code: "no_pickaxe", message: "You need a pickaxe." } });
    expect(await state(farmId)).toEqual({ energy: 0 });
  });

  it("under 6 energy: 4090 too_tired", async () => {
    const app = rolling(99, 6);
    const { cookie, farmId } = await miner(app);
    await env.DB.prepare("update characters set energy = 50 where farm_id = ?").bind(farmId).run();
    const res = await call(app, "POST", SWINGS, cookie, SWING);
    expect(await res.json()).toEqual({ error: { code: "too_tired", message: "Too tired to mine. You need 60 energy." } });
    expect(await state(farmId)).toEqual({ energy: 50 });
  });

  it("bad requests", async () => {
    const app = rolling(60, 1);
    const { cookie } = await miner(app);
    expect((await call(app, "POST", SWINGS, cookie, { tunnelId: "mine-shaft" })).status).toBe(404);
    expect((await call(app, "POST", SWINGS, cookie, "{nope")).status).toBe(400);
    expect((await call(app, "POST", SWINGS, await signedInFarm(), SWING)).status).toBe(404);
  });
});

describe("GATHER-6: parallel swings never go below 0 energy", () => {
  it("five at once with energy for two", async () => {
    const app = rolling(80);
    const { cookie, farmId } = await miner(app);
    await env.DB.prepare("update characters set energy = 120 where farm_id = ?").bind(farmId).run();
    const results = await Promise.all(Array.from({ length: 5 }, () => call(app, "POST", SWINGS, cookie, SWING)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 409, 409, 409]);
    expect(await state(farmId)).toEqual({ energy: 0, stone: 2 });
  });
});
