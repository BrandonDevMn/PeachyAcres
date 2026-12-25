import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, picks, putInBattle, signedInFarm } from "../helpers/session";

// Covers docs/design/skills.md (server side). Dice are raw: a d100 of N is N - 1.

let players = 0;
type Skill = { skill: string; level: number; xp: number; xpToNext: number; chance: number; leveledUp?: boolean };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function player({ items = {} as Record<string, number>, energy = 1000, day = 3, barns = 0 } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, barns, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, ?, ?, 1)",
  )
    .bind(farmId, `Skilled ${++players}`, `skilled ${players}`, NOW, energy, day, barns)
    .run();
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  return { cookie, farmId };
}

const setXp = (farmId: string, skill: string, xp: number) =>
  env.DB.prepare("insert into skills (farm_id, skill, gained) values (?, ?, ?) on conflict (farm_id, skill) do update set gained = excluded.gained").bind(farmId, skill, xp).run();
const xpOf = async (farmId: string, skill: string) =>
  (await env.DB.prepare("select gained as xp from skills where farm_id = ? and skill = ?").bind(farmId, skill).first<{ xp: number }>())?.xp ?? 0;
const skillsOf = async (app: ReturnType<typeof createApp>, cookie: string) => (await json(await call(app, "GET", "/api/v1/me/skills", cookie))).skills as Skill[];

const SWING = ["/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }] as const;

describe("SKILL-1: every player starts at level 1", () => {
  it("six skills, 0 XP, 55%", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie } = await player();
    const res = await call(app, "GET", "/api/v1/me/skills", cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect((await json(res)).skills).toEqual(
      ["fishing", "mining", "foraging", "farming", "ranching", "combat"].map((skill) => ({ skill, level: 1, xp: 0, xpToNext: 100, chance: 55 })),
    );
    expect((await call(app, "GET", "/api/v1/me/skills")).status).toBe(401);
  });
});

describe("SKILL-2, SKILL-3: XP per try, and levels", () => {
  it("a miss still gives 10 XP; the 10th levels up; level 2 finds on a d100 of 45", async () => {
    const app = createApp(() => NOW, picks(44, 44, 0)); // a 45, a 45, then the d10
    const { cookie, farmId } = await player({ items: { pickaxe: 1 } });
    await setXp(farmId, "mining", 90);
    const first = await json(await call(app, "POST", SWING[0], cookie, SWING[1]));
    expect(first.find).toBeNull(); // 45 misses with a Wooden pickaxe at level 1
    expect(first.skill).toEqual({ skill: "mining", level: 2, xp: 0, xpToNext: 200, chance: 56, leveledUp: true });
    const second = await json(await call(app, "POST", SWING[0], cookie, SWING[1]));
    expect(second.find).toEqual({ itemId: "stone", quantity: 1 }); // 45 finds at level 2
    expect(second.skill).toMatchObject({ level: 2, xp: 10, leveledUp: false });
    expect((await skillsOf(app, cookie)).find((s) => s.skill === "mining")).toEqual({ skill: "mining", level: 2, xp: 10, xpToNext: 200, chance: 56 });
  });

  it("a refused try gives nothing", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player({ items: { pickaxe: 1 }, energy: 50 });
    expect((await call(app, "POST", SWING[0], cookie, SWING[1])).status).toBe(409);
    const { cookie: noPole } = await player();
    expect((await call(app, "POST", "/api/v1/me/fishing/casts", noPole, { spotId: "puddlewick-pond" })).status).toBe(409);
    expect(await xpOf(farmId, "mining")).toBe(0);
  });

  it("fishing and foraging count too", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player({ items: { "fishing-pole": 1, axe: 1 } });
    expect((await json(await call(app, "POST", "/api/v1/me/fishing/casts", cookie, { spotId: "puddlewick-pond" }))).skill).toMatchObject({ skill: "fishing", xp: 10 });
    expect((await json(await call(app, "POST", "/api/v1/me/foraging/forages", cookie, { woodlandId: "blossomwood-grove" }))).skill).toMatchObject({ skill: "foraging", xp: 10 });
    expect([await xpOf(farmId, "fishing"), await xpOf(farmId, "foraging")]).toEqual([10, 10]);
  });

  it("two swings at once each count once", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player({ items: { pickaxe: 1 }, energy: 110 });
    const results = await Promise.all([call(app, "POST", SWING[0], cookie, SWING[1]), call(app, "POST", SWING[0], cookie, SWING[1])]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await xpOf(farmId, "mining")).toBe(10);
  });
});

describe("SKILL-2, SKILL-4: Farming XP from watering; the abundant harvest", () => {
  async function farmer(app: ReturnType<typeof createApp>) {
    const p = await player({ items: { "watering-can": 1 }, day: 10 });
    for (const slot of [1, 2, 3])
      await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, ?, 'strawberry', 0, 2, 5)").bind(p.farmId, slot).run();
    void app;
    return p;
  }

  it("Water all gives 1 XP per crop it waters", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await farmer(app);
    const body = await json(await call(app, "POST", "/api/v1/me/field/waterings", cookie, {}));
    expect(body.watered).toBe(3);
    expect(body.skill).toEqual({ skill: "farming", level: 1, xp: 3, xpToNext: 100, chance: 55, leveledUp: false });
    expect(await xpOf(farmId, "farming")).toBe(3);
  });

  it.each([
    [[45, 2], 2, true],
    [[45, 0], 1, true],
    [[34], 1, false],
  ])("dice %o: %s crops, abundant %s; no XP for harvesting", async (raw, crops, abundant) => {
    const app = createApp(() => NOW, picks(...raw));
    const { cookie, farmId } = await player({ items: { "watering-can": 1 }, day: 10 });
    await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 4, 'strawberry', 0, 10, 9)").bind(farmId).run();
    const body = await json(await call(app, "POST", "/api/v1/me/field/harvests", cookie, { slot: 4 }));
    expect(body.harvested).toEqual({ itemId: "strawberry", quantity: crops });
    expect(body.abundant).toBe(abundant);
    const stock = await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = 'strawberry'").bind(farmId).first<{ quantity: number }>();
    expect(stock!.quantity).toBe(crops);
    expect(await xpOf(farmId, "farming")).toBe(0);
  });

  it("Farming level 2 makes 45 abundant", async () => {
    const app = createApp(() => NOW, picks(44, 2));
    const { cookie, farmId } = await player({ items: { "watering-can": 1 }, day: 10 });
    await setXp(farmId, "farming", 100);
    await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 1, 'strawberry', 0, 10, 9)").bind(farmId).run();
    expect((await json(await call(app, "POST", "/api/v1/me/field/harvests", cookie, { slot: 1 }))).harvested.quantity).toBe(2);
  });
});

describe("SKILL-2: Ranching XP per animal", () => {
  async function cow(farmId: string, stall: number) {
    await env.DB.prepare("insert into cows (id, farm_id, barn, stall, name, fed_day, created_at) values (?, ?, 1, ?, 'Bessie', 3, 0)").bind(crypto.randomUUID(), farmId, stall).run();
  }

  it("Milk all on two cows gives 20 XP; Ranching level 2 milks on 40", async () => {
    const app = createApp(() => NOW, picks(39));
    const { cookie, farmId } = await player({ items: { "milk-pail": 1 }, barns: 1 });
    await cow(farmId, 1);
    await cow(farmId, 2);
    await setXp(farmId, "ranching", 100);
    const body = await json(await call(app, "POST", "/api/v1/me/cows/milkings", cookie, { barn: 1 }));
    expect(body.milked.map((m: { milk: boolean }) => m.milk)).toEqual([true, true]);
    expect(body.skill).toMatchObject({ skill: "ranching", level: 2, xp: 20 });
    expect(await xpOf(farmId, "ranching")).toBe(120);
  });

  it("chickens count for Ranching too", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player({ items: { "milk-pail": 1 } });
    await env.DB.prepare("update characters set coops = 1 where farm_id = ?").bind(farmId).run();
    await env.DB.prepare("insert into chickens (id, farm_id, coop, nest, name, fed_day, created_at) values (?, ?, 1, 1, 'Peep', 3, 0)").bind(crypto.randomUUID(), farmId).run();
    const body = await json(await call(app, "POST", "/api/v1/me/chickens/gatherings", cookie, { coop: 1 }));
    expect(body.gathered).toHaveLength(1);
    expect(body.skill).toMatchObject({ skill: "ranching", xp: 10 });
  });
});

describe("SKILL-2: Combat XP per Attack and Run", () => {
  it("each Attack gives 10 Combat XP, once however often it's sent; Run gives none", async () => {
    const app = createApp(() => NOW, picks(0), undefined, picks(0));
    const { cookie, farmId } = await player({ items: { pickaxe: 1, sword: 1 } });
    const battle = await putInBattle(farmId);
    const turn = async (n: number, requestId: string, action: string) => json(await call(app, "POST", "/api/v1/me/battle/turns", cookie, { battleId: battle.id, turn: n, requestId, action }));
    expect((await turn(0, "a", "attack")).skill).toMatchObject({ skill: "combat", xp: 10 });
    await turn(0, "a", "attack");
    expect((await turn(1, "b", "run")).battle.status).toBe("fled");
    expect(await xpOf(farmId, "combat")).toBe(10);
  });
});

describe("ACCOUNT-13: deleting the character", () => {
  it("removes the skills", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player();
    await setXp(farmId, "mining", 4);
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    expect(await xpOf(farmId, "mining")).toBe(0);
  });
});
