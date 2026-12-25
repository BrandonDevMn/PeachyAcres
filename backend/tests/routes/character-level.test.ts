import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import migration from "../../migrations/0035_health_per_level.sql?raw";
import { hashToken } from "../../src/auth/session";
import { xpForLevel } from "../../src/game/skills";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/player.md (server side). AC-3 is in
// tests/game/character-level.test.ts.

let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;
const SWING = ["/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }] as const;

async function player(energy = 1000) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, ?, 1000, 0, 1)",
  )
    .bind(farmId, `Leveller ${++players}`, `leveller ${players}`, NOW, energy)
    .run();
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'pickaxe', 1)").bind(farmId).run();
  return { cookie, farmId };
}

const setXp = (farmId: string, skill: string, xp: number) =>
  env.DB.prepare("insert into skills (farm_id, skill, gained) values (?, ?, ?) on conflict (farm_id, skill) do update set gained = excluded.gained").bind(farmId, skill, xp).run();
const row = (farmId: string) =>
  env.DB.prepare("select level, energy, energy_max as energyMax, health, health_max as healthMax from characters where farm_id = ?").bind(farmId).first();

describe("PLAYER-12: a new character is level 1", () => {
  it("GET says level 1 and 6 of 10", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie } = await player();
    const { character } = await json(await call(app, "GET", "/api/v1/me/character", cookie));
    expect(character.level).toBe(1);
    expect(character.levelProgress).toEqual({ sum: 6, next: 10 });
  });
});

describe("PLAYER-13: a level-up raises only the maximums, at once", () => {
  it("the swing that takes the sum to 10 levels up: 1,100 max energy, 12 max health, nothing refilled", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player();
    await setXp(farmId, "mining", xpForLevel(5) - 1); // Mining 4: the sum is 9
    await env.DB.prepare("update characters set health = 7 where farm_id = ?").bind(farmId).run();
    const swing = await json(await call(app, "POST", SWING[0], cookie, SWING[1]));
    expect(swing.skill).toMatchObject({ skill: "mining", level: 5, leveledUp: true });
    expect(swing.characterLevel).toEqual({ level: 2, leveledUp: true });
    expect(swing.stats).toEqual({ energy: { current: 940, max: 1100 }, health: { current: 7, max: 12 } }); // the answer shows the new maximums
    expect(await row(farmId)).toEqual({ level: 2, energy: 940, energyMax: 1100, health: 7, healthMax: 12 });
    const { character } = await json(await call(app, "GET", "/api/v1/me/character", cookie));
    expect(character).toMatchObject({ level: 2, levelProgress: { sum: 10, next: 20 }, stats: { energy: { current: 940, max: 1100 }, health: { current: 7, max: 12 } } });
    // The next swing doesn't level up again.
    expect((await json(await call(app, "POST", SWING[0], cookie, SWING[1]))).characterLevel).toEqual({ level: 2, leveledUp: false });
  });

  it("sleep fills to the new maximum", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player(300);
    await setXp(farmId, "mining", xpForLevel(5) - 1);
    await call(app, "POST", SWING[0], cookie, SWING[1]);
    expect((await json(await call(app, "POST", "/api/v1/me/sleep", cookie))).stats).toEqual({ energy: { current: 1100, max: 1100 }, health: { current: 12, max: 12 } });
  });

  it("a player owed several levels gets them all on the next action", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player();
    await setXp(farmId, "fishing", xpForLevel(16)); // sum 21 before the swing: level 3
    expect((await json(await call(app, "POST", SWING[0], cookie, SWING[1]))).characterLevel).toEqual({ level: 3, leveledUp: true });
    expect(await row(farmId)).toMatchObject({ level: 3, energyMax: 1200, healthMax: 14 });
  });
});

describe("PLAYER-13: levels from before 2 health a level", () => {
  it("the migration gives 1 more for each, once, and refills nothing", async () => {
    const seven = await player();
    const one = await player();
    await env.DB.prepare("update characters set level = 7, energy_max = 1600, health = 5, health_max = 16 where farm_id = ?").bind(seven.farmId).run();
    await env.DB.prepare(migration.replace(/^--.*$/gm, "").replace("WHERE", `WHERE farm_id in ('${seven.farmId}', '${one.farmId}') and`)).run();
    expect(await row(seven.farmId)).toMatchObject({ level: 7, energyMax: 1600, health: 5, healthMax: 22 });
    expect(await row(one.farmId)).toMatchObject({ level: 1, healthMax: 10 });
  });
});

describe("PLAYER-14: two actions at once level up once", () => {
  it("both see the sum at 10; only one raises the maximums", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player();
    await setXp(farmId, "fishing", xpForLevel(5)); // sum 10, but the stored level is still 1
    await Promise.all([call(app, "POST", SWING[0], cookie, SWING[1]), call(app, "POST", SWING[0], cookie, SWING[1])]);
    expect(await row(farmId)).toMatchObject({ level: 2, energyMax: 1100, healthMax: 12 });
  });
});
