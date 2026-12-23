import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/gathering.md (server side). Everyone starts in Spring, so
// the open woodland is Blossomwood Grove.

const FORAGES = "/api/v1/me/foraging/forages";
const BLOSSOM = { woodlandId: "blossomwood-grove" };
let foragers = 0;

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

/** Dice as the player would see them: the d100, then on a find each open die. */
const rolling = (...dice: number[]) => createApp(() => NOW, picks(...dice.map((r) => r - 1)));

async function forager(app: ReturnType<typeof createApp>, { axe = true, dayCount = 0 } = {}) {
  const cookie = await signedInFarm();
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `MossyBadger${600 + ++foragers}`, iconId: "fox" })).status).toBe(201);
  const farmId = await farmIdOf(cookie);
  if (axe) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'axe', 1)").bind(farmId).run();
  if (dayCount) await env.DB.prepare("update characters set day_count = ? where farm_id = ?").bind(dayCount, farmId).run();
  return { cookie, farmId };
}

async function state(farmId: string) {
  const c = await env.DB.prepare("select energy from characters where farm_id = ?").bind(farmId).first<{ energy: number }>();
  const rows = await env.DB.prepare(
    "select item_id, quantity from inventory where farm_id = ? and item_id in ('oak-wood', 'honey', 'fairy-truffle', 'frostcap-mushroom')",
  )
    .bind(farmId)
    .all<{ item_id: string; quantity: number }>();
  return { energy: c!.energy, ...Object.fromEntries(rows.results.map((r) => [r.item_id, r.quantity])) };
}

describe("GATHER-6: a forage takes its energy and adds the find together", () => {
  it("d100 74: Oak Wood", async () => {
    const app = rolling(74);
    const { cookie, farmId } = await forager(app);
    const res = await call(app, "POST", FORAGES, cookie, BLOSSOM);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      roll: 74,
      d10: null, // GATHER-7
      find: { itemId: "oak-wood", quantity: 1 },
      finds: [{ itemId: "oak-wood", quantity: 1 }],
      stats: { energy: { current: 90, max: 100 }, health: { current: 10, max: 10 } },
      skill: { skill: "foraging", level: 1, xp: 1, xpToNext: 10, chance: 60, leveledUp: false }, // docs/design/skills.md
      characterLevel: { level: 1, leveledUp: false }, // docs/design/player.md
      stage: { skill: "foraging", world: 1, stage: 1, catches: 1, needed: 10, movedUp: false }, // docs/design/stages.md
      tools: [{ itemId: "axe", id: expect.any(String), usesLeft: 99, count: 1, inUse: true }], // docs/design/skills.md
    });
    expect(await state(farmId)).toEqual({ energy: 90, "oak-wood": 1 });
  });

  it("at 3-1 a 10 adds a Fairy Truffle and a 3 Honey; a miss finds nothing but costs energy", async () => {
    const app = rolling(91, 3, 10, 40);
    const { cookie, farmId } = await forager(app);
    await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'foraging', 0, 200)").bind(farmId).run();
    expect(((await (await call(app, "POST", FORAGES, cookie, BLOSSOM)).json()) as { finds: unknown }).finds).toEqual([{ itemId: "oak-wood", quantity: 1 }, { itemId: "honey", quantity: 1 }, { itemId: "fairy-truffle", quantity: 1 }]);
    expect(await (await call(app, "POST", FORAGES, cookie, BLOSSOM)).json()).toMatchObject({ roll: 40, d10: null, find: null });
    expect(await state(farmId)).toEqual({ energy: 80, "oak-wood": 1, honey: 1, "fairy-truffle": 1 });
  });

  it("works in Winter, when the farm is frozen", async () => {
    const app = rolling(99, 10);
    const { cookie, farmId } = await forager(app, { dayCount: 95 });
    const res = await call(app, "POST", FORAGES, cookie, { woodlandId: "shiverpine-forest" });
    expect(res.status).toBe(200);
    expect(await state(farmId)).toEqual({ energy: 90, "oak-wood": 1 });
  });
});

describe("GATHER-2: what stops a forage, nothing changes", () => {
  it("another season's woodland: 409 out_of_season", async () => {
    const app = rolling(99, 10);
    const { cookie, farmId } = await forager(app);
    const res = await call(app, "POST", FORAGES, cookie, { woodlandId: "shiverpine-forest" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "out_of_season", message: "This woodland is closed until Winter." } });
    expect(await state(farmId)).toEqual({ energy: 100 });
  });

  it("no axe: 409 no_axe", async () => {
    const app = rolling(99, 10);
    const { cookie, farmId } = await forager(app, { axe: false });
    const res = await call(app, "POST", FORAGES, cookie, BLOSSOM);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "no_axe", message: "You need an axe." } });
    expect(await state(farmId)).toEqual({ energy: 100 });
  });

  it("too tired: 409 too_tired", async () => {
    const app = rolling(99, 10);
    const { cookie, farmId } = await forager(app);
    await env.DB.prepare("update characters set energy = 9 where farm_id = ?").bind(farmId).run();
    const res = await call(app, "POST", FORAGES, cookie, BLOSSOM);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "too_tired", message: "Too tired to forage. You need 10 energy." } });
    expect(await state(farmId)).toEqual({ energy: 9 });
  });

  it("unknown woodland 404, bad input 400, no character 404, signed out 401", async () => {
    const app = rolling(99, 10);
    const { cookie, farmId } = await forager(app);
    expect((await call(app, "POST", FORAGES, cookie, { woodlandId: "mine-shaft" })).status).toBe(404);
    expect((await call(app, "POST", FORAGES, cookie, "{")).status).toBe(400);
    expect(await state(farmId)).toEqual({ energy: 100 });
    expect((await call(app, "POST", FORAGES, await signedInFarm(), BLOSSOM)).status).toBe(404);
    expect((await call(app, "POST", FORAGES, undefined, BLOSSOM)).status).toBe(401);
  });

  it("the last 10 energy can't be spent twice at once", async () => {
    const app = rolling(99, 99);
    const { cookie, farmId } = await forager(app);
    await env.DB.prepare("update characters set energy = 10 where farm_id = ?").bind(farmId).run();
    const both = await Promise.all([call(app, "POST", FORAGES, cookie, BLOSSOM), call(app, "POST", FORAGES, cookie, BLOSSOM)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await state(farmId)).toEqual({ energy: 0, "oak-wood": 1 });
  });
});
