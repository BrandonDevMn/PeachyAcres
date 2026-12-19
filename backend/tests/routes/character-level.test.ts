import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { xpForLevel } from "../../src/game/skills";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/specs/054-character-level.md, AC-1, AC-2 and AC-4 (server side). AC-3 is in
// tests/game/character-level.test.ts.

let players = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;
const SWING = ["/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }] as const;

async function player(energy = 100) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare(
    "insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count) values (?, ?, ?, 'fox', ?, ?, 100, 0)",
  )
    .bind(farmId, `Leveller ${++players}`, `leveller ${players}`, NOW, energy)
    .run();
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'pickaxe', 1)").bind(farmId).run();
  return { cookie, farmId };
}

const setXp = (farmId: string, skill: string, xp: number) =>
  env.DB.prepare("insert into skills (farm_id, skill, xp) values (?, ?, ?) on conflict (farm_id, skill) do update set xp = excluded.xp").bind(farmId, skill, xp).run();
const row = (farmId: string) =>
  env.DB.prepare("select level, energy, energy_max as energyMax, health, health_max as healthMax from characters where farm_id = ?").bind(farmId).first();

describe("AC-1: a new character is level 1", () => {
  it("GET says level 1 and 6 of 10", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie } = await player();
    const { character } = await json(await call(app, "GET", "/api/v1/me/character", cookie));
    expect(character.level).toBe(1);
    expect(character.levelProgress).toEqual({ sum: 6, next: 10 });
  });
});

describe("AC-2: a level-up raises only the maximums, at once", () => {
  it("the swing that takes the sum to 10 levels up: 110 max energy, 11 max health, nothing refilled", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player();
    await setXp(farmId, "mining", xpForLevel(5) - 1); // Mining 4: the sum is 9
    await env.DB.prepare("update characters set health = 7 where farm_id = ?").bind(farmId).run();
    const swing = await json(await call(app, "POST", SWING[0], cookie, SWING[1]));
    expect(swing.skill).toMatchObject({ skill: "mining", level: 5, leveledUp: true });
    expect(swing.characterLevel).toEqual({ level: 2, leveledUp: true });
    expect(swing.stats).toEqual({ energy: { current: 90, max: 110 }, health: { current: 7, max: 11 } }); // the answer shows the new maximums
    expect(await row(farmId)).toEqual({ level: 2, energy: 90, energyMax: 110, health: 7, healthMax: 11 });
    const { character } = await json(await call(app, "GET", "/api/v1/me/character", cookie));
    expect(character).toMatchObject({ level: 2, levelProgress: { sum: 10, next: 20 }, stats: { energy: { current: 90, max: 110 }, health: { current: 7, max: 11 } } });
    // The next swing doesn't level up again.
    expect((await json(await call(app, "POST", SWING[0], cookie, SWING[1]))).characterLevel).toEqual({ level: 2, leveledUp: false });
  });

  it("sleep fills to the new maximum", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player(30);
    await setXp(farmId, "mining", xpForLevel(5) - 1);
    await call(app, "POST", SWING[0], cookie, SWING[1]);
    expect((await json(await call(app, "POST", "/api/v1/me/sleep", cookie))).stats).toEqual({ energy: { current: 110, max: 110 }, health: { current: 11, max: 11 } });
  });

  it("a player owed several levels gets them all on the next action", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player();
    await setXp(farmId, "fishing", xpForLevel(16)); // sum 21 before the swing: level 3
    expect((await json(await call(app, "POST", SWING[0], cookie, SWING[1]))).characterLevel).toEqual({ level: 3, leveledUp: true });
    expect(await row(farmId)).toMatchObject({ level: 3, energyMax: 120, healthMax: 12 });
  });
});

describe("AC-4: two actions at once level up once", () => {
  it("both see the sum at 10; only one raises the maximums", async () => {
    const app = createApp(() => NOW, picks(0));
    const { cookie, farmId } = await player();
    await setXp(farmId, "fishing", xpForLevel(5)); // sum 10, but the stored level is still 1
    await Promise.all([call(app, "POST", SWING[0], cookie, SWING[1]), call(app, "POST", SWING[0], cookie, SWING[1])]);
    expect(await row(farmId)).toMatchObject({ level: 2, energyMax: 110, healthMax: 11 });
  });
});
