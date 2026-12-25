import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/fishing.md and gathering.md (server side).

const CASTS = "/api/v1/me/fishing/casts";
const CAST = { spotId: "puddlewick-pond" };

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

/** A signed-in farm with a character made the normal way (100 energy, a pole, 10 gold). */
let anglers = 0;

async function angler(app: ReturnType<typeof createApp>): Promise<{ cookie: string; farmId: string }> {
  // Names are unique, so each test's angler gets its own number.
  const name = `SunnyPeach${900 + ++anglers}`;
  const cookie = await signedInFarm();
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: name, iconId: "fox" })).status).toBe(201);
  const farmId = await farmIdOf(cookie);
  // docs/design/town.md: nobody starts with a pole any more; this angler has one.
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'fishing-pole', 1)").bind(farmId).run();
  return { cookie, farmId };
}

async function state(farmId: string) {
  const c = await env.DB.prepare("select energy, day_count from characters where farm_id = ?").bind(farmId).first<{ energy: number; day_count: number }>();
  const t = await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = 'trout'").bind(farmId).first<{ quantity: number }>();
  return { energy: c!.energy, trout: t?.quantity ?? 0, dayCount: c!.day_count };
}

// The app's random source picks 0..max-1; a die shows that + 1. Name generation also draws, but
// these tests make characters by name, so every draw here is a die: the d100, then on a catch the
// rarity (1 to 10,000, Common lowest) and which of its fish (1 or 2).
const rolling = (...dice: number[]) => createApp(() => NOW, picks(...dice.map((r) => r - 1)));

describe("GATHER-3, GATHER-6: a cast takes its energy and adds a trout on a catch", () => {
  it("a catch (d100 74): 200, the rolls, one trout, energy 94", async () => {
    const app = rolling(74, 1, 1);
    const { cookie, farmId } = await angler(app);
    const res = await call(app, "POST", CASTS, cookie, CAST);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      roll: 74,
      d6: null, // GATHER-7
      catch: { itemId: "trout", quantity: 1 },
      finds: [{ itemId: "trout", quantity: 1 }],
      rarity: "common", // FISH-3
      first: true, // FISH-10
      stats: { energy: { current: 940, max: 1000 }, health: { current: 10, max: 10 } },
      skill: { skill: "fishing", level: 1, xp: 10, xpToNext: 100, chance: 55, leveledUp: false }, // docs/design/skills.md
      characterLevel: { level: 1, leveledUp: false }, // docs/design/player.md
      tools: [{ itemId: "fishing-pole", id: expect.any(String), usesLeft: 99, count: 1, inUse: true }], // docs/design/skills.md
    });
    expect(await state(farmId)).toEqual({ energy: 940, trout: 1, dayCount: 0 });
  });

  it("a miss (roll 35): no trout, energy still goes down", async () => {
    const app = rolling(35);
    const { cookie, farmId } = await angler(app);
    expect(await (await call(app, "POST", CASTS, cookie, CAST)).json()).toEqual({
      roll: 35,
      d6: null,
      catch: null,
      finds: [],
      stats: { energy: { current: 940, max: 1000 }, health: { current: 10, max: 10 } },
      skill: { skill: "fishing", level: 1, xp: 10, xpToNext: 100, chance: 55, leveledUp: false }, // docs/design/skills.md
      characterLevel: { level: 1, leveledUp: false }, // docs/design/player.md
      tools: [{ itemId: "fishing-pole", id: expect.any(String), usesLeft: 99, count: 1, inUse: true }], // a miss wears it too
    });
    expect(await state(farmId)).toEqual({ energy: 940, trout: 0, dayCount: 0 });
  });

  it("fish add up", async () => {
    const app = rolling(46, 1, 1, 100, 1, 1, 3);
    const { cookie, farmId } = await angler(app);
    for (let i = 0; i < 3; i++) await call(app, "POST", CASTS, cookie, CAST);
    expect(await state(farmId)).toEqual({ energy: 820, trout: 2, dayCount: 0 });
    const inv = (await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()) as { items: { itemId: string }[] };
    expect(inv.items.map((i) => i.itemId)).toEqual(["fishing-pole", "trout"]); // docs/design/town.md: no starting Peachies or Pickaxe
  });
});

describe("GATHER-2: under 6 energy", () => {
  it("409 too_tired, nothing changes", async () => {
    const app = rolling(99);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set energy = 50 where farm_id = ?").bind(farmId).run();
    const res = await call(app, "POST", CASTS, cookie, CAST);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "too_tired", message: "Too tired to fish. You need 60 energy." } });
    expect(await state(farmId)).toEqual({ energy: 50, trout: 0, dayCount: 0 });
  });

  it("exactly 10 is enough, then 0 is not", async () => {
    const app = rolling(80, 1, 1);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set energy = 60 where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", CASTS, cookie, CAST)).status).toBe(200);
    expect((await call(app, "POST", CASTS, cookie, CAST)).status).toBe(409);
    expect(await state(farmId)).toEqual({ energy: 0, trout: 1, dayCount: 0 });
  });
});

describe("GATHER-2: without a fishing pole", () => {
  it("409 no_fishing_pole, nothing changes (checked before energy)", async () => {
    const app = rolling(99);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'fishing-pole'").bind(farmId).run();
    await env.DB.prepare("update characters set energy = 0 where farm_id = ?").bind(farmId).run();
    const res = await call(app, "POST", CASTS, cookie, CAST);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "no_fishing_pole", message: "You need a fishing pole." } });
    expect(await state(farmId)).toEqual({ energy: 0, trout: 0, dayCount: 0 });
  });
});

describe("GATHER-6: casts at the same time never take energy below 0", () => {
  it("five casts at once with energy for two: two succeed, energy 0", async () => {
    const app = createApp(() => NOW, (sides) => (sides === 100 ? 89 : 0));
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set energy = 120 where farm_id = ?").bind(farmId).run();
    const results = await Promise.all(Array.from({ length: 5 }, () => call(app, "POST", CASTS, cookie, CAST)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 409, 409, 409]);
    expect(await state(farmId)).toEqual({ energy: 0, trout: 2, dayCount: 0 });
  });
});

describe("GATHER-6: fishing doesn't move time", () => {
  it("the date stays", async () => {
    const app = rolling(60, 1);
    const { cookie } = await angler(app);
    await call(app, "POST", CASTS, cookie, CAST);
    const body = (await (await call(app, "GET", "/api/v1/me/character", cookie)).json()) as { character: { date: unknown } };
    expect(body.character.date).toEqual({ dayCount: 0, year: 1, month: "sprong", day: 1 });
  });
});

describe("GATHER-1, GATHER-7, GATHER-12: one pond all year", () => {
  it.each(["lazy-lure-pond", "trout-pond", "puddlewick-pond", "sizzlewater-pond", "tumbleleaf-pond", "shiverdeep-pond"])("%s, as an old page may ask for, fishes at the open pond in any season", async (spotId) => {
    for (const day of [0, 35, 65, 100]) {
      const app = rolling(88, 1, 1);
      const { cookie, farmId } = await angler(app);
      await env.DB.prepare("update characters set day_count = ? where farm_id = ?").bind(day, farmId).run();
      await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'fishing', 0, 200)").bind(farmId).run();
      const res = await call(app, "POST", CASTS, cookie, { spotId });
      expect(res.status).toBe(200);
      expect(((await res.json()) as { finds: unknown }).finds).toEqual([{ itemId: "trout", quantity: 1 }]);
    }
  });
});

describe("GATHER-2: bad requests", () => {
  it("an unknown spot is 404, bad JSON or no spot is 400, no character is 404, signed out is 401", async () => {
    const app = rolling(60, 1);
    const { cookie } = await angler(app);
    expect((await call(app, "POST", CASTS, cookie, { spotId: "ocean" })).status).toBe(404);
    expect((await call(app, "POST", CASTS, cookie, "{nope")).status).toBe(400);
    expect((await call(app, "POST", CASTS, cookie, {})).status).toBe(404);
    const bare = await signedInFarm();
    const res = await call(app, "POST", CASTS, bare, CAST);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "not_found", message: "No character yet" } });
    expect((await call(app, "POST", CASTS, undefined, CAST)).status).toBe(401);
  });
});

describe("FISH-1: no stages", () => {
  const stages = async (app: ReturnType<typeof createApp>, cookie: string) => ((await (await call(app, "GET", "/api/v1/me/stages", cookie)).json()) as { stages: unknown[] }).stages[0];

  it("a farm that had climbed to 100 bites on the same roll as a new one, and its old stage stays where it was", async () => {
    const app = rolling(46, 1, 1);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'fishing', 0, 993)").bind(farmId).run();
    const before = await stages(app, cookie);
    const body = (await (await call(app, "POST", CASTS, cookie, CAST)).json()) as Record<string, unknown>;
    expect(body.catch).toEqual({ itemId: "trout", quantity: 1 });
    expect(body.stage).toBeUndefined();
    expect(await stages(app, cookie)).toEqual(before);
  });

  it.each([{ world: 1, stage: 1 }, { world: 9, stage: 9 }, "nonsense"])("BE-7: a stage an old page sends (%j) is ignored", async (stage) => {
    const app = rolling(46, 1, 1);
    const { cookie } = await angler(app);
    expect((await call(app, "POST", CASTS, cookie, { ...CAST, stage })).status).toBe(200);
  });
});

describe("FISH-2, FISH-3, FISH-5: what a catch is", () => {
  it.each([
    [1, 2, "puddle-perch", "common"],
    [71270, 1, "clover-carp", "uncommon"],
    [100000, 2, "blossomtide-leviathan", "mythic"],
  ])("a rarity roll of %s and a fish roll of %s: 1 %s, %s", async (rarityRoll, fishRoll, fish, rarity) => {
    const app = rolling(100, rarityRoll, fishRoll);
    const { cookie } = await angler(app);
    expect(await (await call(app, "POST", CASTS, cookie, CAST)).json()).toMatchObject({ catch: { itemId: fish, quantity: 1 }, finds: [{ itemId: fish, quantity: 1 }], rarity });
  });
});

describe("FISH-9: the season is the player's own", () => {
  it.each([[29, "blossomtide-leviathan"], [30, "sunfire-phoenixfish"], [60, "everember-wyrmfish"], [119, "aurora-ray"], [120, "blossomtide-leviathan"]])("day %s: %s", async (day, fish) => {
    const app = rolling(100, 100000, 2);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set day_count = ? where farm_id = ?").bind(day, farmId).run();
    expect(await (await call(app, "POST", CASTS, cookie, CAST)).json()).toMatchObject({ catch: { itemId: fish, quantity: 1 }, rarity: "mythic" });
  });
});

describe("FISH-8: catches are counted", () => {
  const counts = async (farmId: string) => (await env.DB.prepare("select item_id, caught from fish_catches where farm_id = ? order by item_id").bind(farmId).all<{ item_id: string; caught: number }>()).results;

  it("by fish, not on a miss, and selling them changes nothing", async () => {
    const app = rolling(100, 1, 1, 100, 1, 1, 100, 100000, 1, 1);
    const { cookie, farmId } = await angler(app);
    for (let i = 0; i < 4; i++) await call(app, "POST", CASTS, cookie, CAST);
    const all = [{ item_id: "starfall-dragonfish", caught: 1 }, { item_id: "trout", caught: 2 }];
    expect(await counts(farmId)).toEqual(all);
    expect((await call(app, "POST", "/api/v1/me/gill/sales", cookie, { itemId: "trout", quantity: 2 })).status).toBe(200);
    expect(await counts(farmId)).toEqual(all);
  });

  it("two casts at once with energy for one count one", async () => {
    const app = createApp(() => NOW, (sides) => (sides === 100 ? 99 : 0));
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set energy = 60 where farm_id = ?").bind(farmId).run();
    await Promise.all([0, 1].map(() => call(app, "POST", CASTS, cookie, CAST)));
    expect(await counts(farmId)).toEqual([{ item_id: "trout", caught: 1 }]);
  });
});
