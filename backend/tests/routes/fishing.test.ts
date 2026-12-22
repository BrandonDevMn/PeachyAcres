import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/gathering.md 021-seasonal-ponds.md AC-4 to AC-6
// (server side). Everyone starts in Spring, so the open pond is Puddlewick Pond.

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
// these tests make characters by name, so every draw here is a die: the d100, then on a catch
// one for each open die (none at 1-1).
const rolling = (...dice: number[]) => createApp(() => NOW, picks(...dice.map((r) => r - 1)));

describe("GATHER-3, GATHER-6: a cast takes its energy and adds a trout on a catch", () => {
  it("a catch (d100 74): 200, the rolls, one trout, energy 90", async () => {
    const app = rolling(74);
    const { cookie, farmId } = await angler(app);
    const res = await call(app, "POST", CASTS, cookie, CAST);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      roll: 74,
      d6: null, // GATHER-7
      catch: { itemId: "trout", quantity: 1 },
      finds: [{ itemId: "trout", quantity: 1 }],
      stats: { energy: { current: 90, max: 100 }, health: { current: 10, max: 10 } },
      skill: { skill: "fishing", level: 1, xp: 1, xpToNext: 10, chance: 60, leveledUp: false }, // docs/design/skills.md
      characterLevel: { level: 1, leveledUp: false }, // docs/design/player.md
      stage: { skill: "fishing", world: 1, stage: 1, catches: 1, needed: 10, movedUp: false }, // docs/design/stages.md
      tools: [{ itemId: "fishing-pole", id: expect.any(String), usesLeft: 99, count: 1, inUse: true }], // docs/design/skills.md
    });
    expect(await state(farmId)).toEqual({ energy: 90, trout: 1, dayCount: 0 });
  });

  it("a miss (roll 40): no trout, energy still goes down", async () => {
    const app = rolling(40);
    const { cookie, farmId } = await angler(app);
    expect(await (await call(app, "POST", CASTS, cookie, CAST)).json()).toEqual({
      roll: 40,
      d6: null,
      catch: null,
      finds: [],
      stats: { energy: { current: 90, max: 100 }, health: { current: 10, max: 10 } },
      skill: { skill: "fishing", level: 1, xp: 1, xpToNext: 10, chance: 60, leveledUp: false }, // docs/design/skills.md
      characterLevel: { level: 1, leveledUp: false }, // docs/design/player.md
      tools: [{ itemId: "fishing-pole", id: expect.any(String), usesLeft: 99, count: 1, inUse: true }], // a miss wears it too
    });
    expect(await state(farmId)).toEqual({ energy: 90, trout: 0, dayCount: 0 });
  });

  it("trout add up", async () => {
    const app = rolling(41, 100, 3);
    const { cookie, farmId } = await angler(app);
    for (let i = 0; i < 3; i++) await call(app, "POST", CASTS, cookie, CAST);
    expect(await state(farmId)).toEqual({ energy: 70, trout: 2, dayCount: 0 });
    const inv = (await (await call(app, "GET", "/api/v1/me/inventory", cookie)).json()) as { items: { itemId: string }[] };
    expect(inv.items.map((i) => i.itemId)).toEqual(["fishing-pole", "trout"]); // docs/design/town.md: no starting Peachies or Pickaxe
  });
});

describe("GATHER-2: under 10 energy", () => {
  it("409 too_tired, nothing changes", async () => {
    const app = rolling(99);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set energy = 9 where farm_id = ?").bind(farmId).run();
    const res = await call(app, "POST", CASTS, cookie, CAST);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "too_tired", message: "Too tired to fish. You need 10 energy." } });
    expect(await state(farmId)).toEqual({ energy: 9, trout: 0, dayCount: 0 });
  });

  it("exactly 10 is enough, then 0 is not", async () => {
    const app = rolling(80, 1);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set energy = 10 where farm_id = ?").bind(farmId).run();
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
    const app = rolling(90);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set energy = 20 where farm_id = ?").bind(farmId).run();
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

describe("GATHER-5: the pond's own fish", () => {
  it("at 3-1 a d10 of 10 adds a Bloom Bass to the Trout", async () => {
    const app = rolling(99, 10, 99, 9);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'fishing', 0, 200)").bind(farmId).run();
    const first = (await (await call(app, "POST", CASTS, cookie, CAST)).json()) as Record<string, unknown>;
    expect(first).toMatchObject({ roll: 99, d6: null, catch: { itemId: "trout", quantity: 1 }, finds: [{ itemId: "trout", quantity: 1 }, { itemId: "bloom-bass", quantity: 1 }] });
    await call(app, "POST", CASTS, cookie, CAST);
    const fish = await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = 'bloom-bass'").bind(farmId).first();
    expect(fish).toEqual({ quantity: 1 });
    expect(await state(farmId)).toMatchObject({ energy: 80, trout: 2 });
  });
});

describe("GATHER-2: another season's pond is closed", () => {
  it.each([
    ["sizzlewater-pond", "Summer"],
    ["tumbleleaf-pond", "Fall"],
    ["shiverdeep-pond", "Winter"],
  ])("%s: 409 out_of_season, nothing changes", async (spotId, month) => {
    const app = rolling(99, 6);
    const { cookie, farmId } = await angler(app);
    const res = await call(app, "POST", CASTS, cookie, { spotId });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "out_of_season", message: `This pond is closed until ${month}.` } });
    expect(await state(farmId)).toEqual({ energy: 100, trout: 0, dayCount: 0 });
  });

  it("in Fall, Tumbleleaf is open and Puddlewick is not", async () => {
    const app = rolling(90, 6);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set day_count = 65 where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", CASTS, cookie, CAST)).status).toBe(409);
    const res = await call(app, "POST", CASTS, cookie, { spotId: "tumbleleaf-pond" });
    expect(((await res.json()) as { catch: unknown }).catch).toEqual({ itemId: "trout", quantity: 1 });
  });
});

describe("GATHER-7: old pages asking for the Trout pond", () => {
  it("fish at this season's pond", async () => {
    const app = rolling(88, 6);
    const { cookie, farmId } = await angler(app);
    await env.DB.prepare("update characters set day_count = 100 where farm_id = ?").bind(farmId).run();
    const res = await call(app, "POST", CASTS, cookie, { spotId: "trout-pond" });
    expect(res.status).toBe(200);
    expect(((await res.json()) as { catch: unknown }).catch).toEqual({ itemId: "trout", quantity: 1 });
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
