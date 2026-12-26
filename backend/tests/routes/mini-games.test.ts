import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { NOW, call, picks, putInBattle, signedInFarm } from "../helpers/session";

// Covers docs/design/mini-games.md (server side).

const START = "/api/v1/me/mini-games";
const FINISH = "/api/v1/me/mini-games/finishes";
let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;
/** Dice as the player would see them. */
const rolling = (...dice: number[]) => createApp(() => NOW, picks(...dice.map((r) => r - 1)));

async function farmer({ energy = 1000, tool = "pickaxe" as string | null, catches = 0, cleared = 0 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, 0, 1)")
    .bind(farmId, `Player ${++players}`, `mini player ${players}`, NOW, energy).run();
  if (tool) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, 1)").bind(farmId, tool).run();
  if (catches) await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'mining', 0, ?)").bind(farmId, catches).run();
  if (cleared) await env.DB.prepare("insert into mine_bosses (farm_id, cleared) values (?, ?)").bind(farmId, cleared).run();
  return { cookie, farmId };
}
const bag = async (farmId: string) => Object.fromEntries((await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>()).results.map((r) => [r.item_id, r.quantity]));
const energyOf = async (farmId: string) => (await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>())!.energy;
const catchesOf = async (farmId: string) => (await env.DB.prepare("select catches from stages where farm_id = ? and skill = 'mining'").bind(farmId).first<{ catches: number }>())?.catches ?? 0;

describe("MINI-2, MINI-3: a round starts", () => {
  it("five goes are rolled and paid for at once, and the finds wait", async () => {
    const app = rolling(100, 1, 100, 1, 100); // hit, miss, hit, miss, hit
    const { cookie, farmId } = await farmer();
    const res = await call(app, "POST", START, cookie, { skill: "mining" });
    expect(res.status).toBe(201);
    expect(await json(res)).toEqual({
      roundId: expect.any(String),
      goes: balance.miniGames.goesPerRound,
      finds: [{ go: 0, itemId: "stone" }, { go: 2, itemId: "stone" }, { go: 4, itemId: "stone" }],
      stats: { energy: { current: 700, max: 1000 }, health: { current: 10, max: 10 } },
      skill: { skill: "mining", level: 1, xp: 50, xpToNext: 100, chance: 55, leveledUp: false },
      characterLevel: { level: 1, leveledUp: false },
      tools: [{ itemId: "pickaxe", id: expect.any(String), usesLeft: 95, count: 1, inUse: true }],
    });
    expect(await bag(farmId)).toEqual({ pickaxe: 1 });
  });

  it("fewer goes with energy for fewer, and with fewer uses left; a spent tool breaks", async () => {
    const app = rolling(1);
    const low = await farmer({ energy: 130 });
    expect(await json(await call(app, "POST", START, low.cookie, { skill: "mining" }))).toMatchObject({ goes: 2, stats: { energy: { current: 10 } } });
    const old = await farmer();
    await env.DB.batch([
      env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values (?1 || '-p', ?1, 'pickaxe', 3)").bind(old.farmId),
      env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?1, 'pickaxe', 'pickaxe', ?1 || '-p')").bind(old.farmId),
    ]);
    expect(await json(await call(app, "POST", START, old.cookie, { skill: "mining" }))).toMatchObject({ goes: 3, broke: "pickaxe", stats: { energy: { current: 820 } } });
    expect(await bag(old.farmId)).toEqual({});
  });

  it("refuses as a go does, and changes nothing", async () => {
    const app = rolling(100);
    const cases = [
      [await farmer({ energy: 59 }), "mining", 409, "too_tired"],
      [await farmer({ tool: null }), "mining", 409, "no_pickaxe"],
      [await farmer({ tool: null }), "fishing", 409, "no_fishing_pole"],
      [await farmer({ tool: null }), "foraging", 409, "no_axe"],
      [await farmer(), "combat", 400, "bad_request"],
      [await farmer({ catches: 90 }), "mining", 409, "stage_locked"], // a boss's stage is only the fight
    ] as const;
    for (const [who, skill, status, code] of cases) {
      const before = await energyOf(who.farmId);
      const res = await call(app, "POST", START, who.cookie, { skill });
      expect([res.status, (await json(res)).error.code]).toEqual([status, code]);
      expect(await energyOf(who.farmId)).toBe(before);
    }
    const fighting = await farmer();
    await putInBattle(fighting.farmId);
    expect((await json(await call(app, "POST", START, fighting.cookie, { skill: "mining" }))).error.code).toBe("in_battle");
    const picky = await farmer();
    await env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, 'pickaxe', null, null)").bind(picky.farmId).run();
    expect((await json(await call(app, "POST", START, picky.cookie, { skill: "mining" }))).error.code).toBe("no_tool_picked");
    expect((await call(app, "POST", START, await signedInFarm(), { skill: "mining" })).status).toBe(404);
    expect((await call(app, "POST", START, picky.cookie, "nonsense")).status).toBe(400);
    expect((await call(app, "POST", START, (await farmer()).cookie, { skill: "mining", stage: { world: 0, stage: 1 } })).status).toBe(400);
  });

  it("two starts at once never take energy below 0", async () => {
    const app = rolling(100);
    const { cookie, farmId } = await farmer({ energy: 300 });
    const both = await Promise.all([1, 2].map(() => call(app, "POST", START, cookie, { skill: "mining" })));
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await energyOf(farmId)).toBe(0);
  });
});

describe("MINI-4, MINI-5: a round ends", () => {
  it("gives only what was earned, and only once, even with two at once", async () => {
    const app = rolling(100);
    const { cookie, farmId } = await farmer();
    const { roundId } = await json(await call(app, "POST", START, cookie, { skill: "mining" }));
    const both = await Promise.all([1, 2].map(() => call(app, "POST", FINISH, cookie, { roundId, kept: [0, 3] })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await bag(farmId)).toEqual({ pickaxe: 1, stone: 2 });
    expect(await json(both.find((r) => r.status === 200)!)).toEqual({
      finds: [{ itemId: "stone", quantity: 2 }],
      stage: { skill: "mining", world: 1, stage: 1, catches: 2, needed: 10, movedUp: false },
    });
    expect((await json(await call(app, "POST", FINISH, cookie, { roundId, kept: [0] }))).error.code).toBe("game_over");
  });

  it("failing everything brings nothing, and the energy stays spent", async () => {
    const app = rolling(100);
    const { cookie, farmId } = await farmer();
    const { roundId } = await json(await call(app, "POST", START, cookie, { skill: "mining" }));
    expect(await json(await call(app, "POST", FINISH, cookie, { roundId, kept: [] }))).toEqual({ finds: [] });
    expect([await bag(farmId), await energyOf(farmId), await catchesOf(farmId)]).toEqual([{ pickaxe: 1 }, 700, 0]);
  });

  it("only finds the server rolled can be earned, and a new round ends the last", async () => {
    const app = rolling(100, 1);
    const { cookie, farmId } = await farmer();
    const first = await json(await call(app, "POST", START, cookie, { skill: "mining" }));
    for (const kept of [[9], [-1], [0, 0], [0.5], "0", undefined]) {
      expect((await call(app, "POST", FINISH, cookie, { roundId: first.roundId, kept })).status).toBe(400);
    }
    expect((await call(app, "POST", FINISH, cookie, { kept: [0] })).status).toBe(400);
    expect((await call(app, "POST", FINISH, cookie, "nonsense")).status).toBe(400);
    await call(app, "POST", START, cookie, { skill: "mining" });
    expect((await json(await call(app, "POST", FINISH, cookie, { roundId: first.roundId, kept: [0] }))).error.code).toBe("game_over");
    expect(await bag(farmId)).toEqual({ pickaxe: 1 });
  });
});

describe("MINI-6: a round and its stage", () => {
  it("a go with several finds is one catch, and a round never counts past the stage it began on", async () => {
    const app = rolling(100); // everything open, every time
    const { cookie, farmId } = await farmer({ catches: 48, cleared: 40 });
    const round = await json(await call(app, "POST", START, cookie, { skill: "mining" }));
    const kept = round.finds.map((_: unknown, i: number) => i);
    expect(round.finds.length).toBe(10); // Stone and Coal, five times;
    const done = await json(await call(app, "POST", FINISH, cookie, { roundId: round.roundId, kept }));
    expect(await catchesOf(farmId)).toBe(50); // five goes, two to clear it
    expect(done.stage).toMatchObject({ world: 1, stage: 6, catches: 0, movedUp: true });
    expect(done.finds).toContainEqual({ itemId: "stone", quantity: 5 });
  });

  it("a cleared stage gives finds but no catches", async () => {
    const app = rolling(100);
    const { cookie, farmId } = await farmer({ catches: 25 });
    const { roundId } = await json(await call(app, "POST", START, cookie, { skill: "mining", stage: { world: 1, stage: 1 } }));
    expect(await json(await call(app, "POST", FINISH, cookie, { roundId, kept: [0, 1] }))).toEqual({ finds: [{ itemId: "stone", quantity: 2 }] });
    expect(await catchesOf(farmId)).toBe(25);
  });

  it("works the woods too", async () => {
    const { cookie, farmId } = await farmer({ tool: "axe" });
    const app = rolling(100);
    const { roundId, finds } = await json(await call(app, "POST", START, cookie, { skill: "foraging" }));
    expect(finds[0]).toEqual({ go: 0, itemId: "oak-wood" });
    expect((await json(await call(app, "POST", FINISH, cookie, { roundId, kept: [0] }))).stage).toMatchObject({ skill: "foraging", catches: 1 });
    expect(await bag(farmId)).toEqual({ axe: 1, "oak-wood": 1 });
  });
});

describe("MINI-7, MINI-8: fishing", () => {
  it("a start says only that something bites; the fish are told once landed, the first of each marked", async () => {
    // Each cast: the d100, the rarity (1 is Common), which fish. The same Trout five times.
    const app = createApp(() => NOW, picks(99, 0, 0));
    const { cookie, farmId } = await farmer({ tool: "fishing-pole" });
    const round = await json(await call(app, "POST", START, cookie, { skill: "fishing" }));
    expect(round.finds).toEqual([0, 1, 2, 3, 4].map((go) => ({ go })));
    expect(JSON.stringify(round)).not.toMatch(/trout|common/);
    const done = await json(await call(app, "POST", FINISH, cookie, { roundId: round.roundId, kept: [1, 4] }));
    expect(done).toEqual({
      finds: [{ itemId: "trout", quantity: 2 }],
      caught: [{ itemId: "trout", rarity: "common", first: true }, { itemId: "trout", rarity: "common" }],
    });
    expect(await bag(farmId)).toEqual({ "fishing-pole": 1, trout: 2 });
    const caught = await env.DB.prepare("select caught from fish_catches where farm_id = ? and item_id = 'trout'").bind(farmId).first<{ caught: number }>();
    expect(caught!.caught).toBe(2); // FISH-8
    const again = await json(await call(app, "POST", START, cookie, { skill: "fishing" }));
    expect((await json(await call(app, "POST", FINISH, cookie, { roundId: again.roundId, kept: [0] }))).caught).toEqual([{ itemId: "trout", rarity: "common" }]);
  });

  it("a fish that got away isn't told, and isn't in the Fishe-dex", async () => {
    const app = createApp(() => NOW, picks(99, 0, 0));
    const { cookie, farmId } = await farmer({ tool: "fishing-pole" });
    const { roundId } = await json(await call(app, "POST", START, cookie, { skill: "fishing" }));
    expect(await json(await call(app, "POST", FINISH, cookie, { roundId, kept: [] }))).toEqual({ finds: [], caught: [] });
    expect(await env.DB.prepare("select 1 from fish_catches where farm_id = ?").bind(farmId).first()).toBeNull();
  });
});
