import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/player.md PLAYER-17: farmers from before energy grew ten times.

const app = createApp(() => NOW);
let players = 0;

/** A farmer as the code before change 173 left them. */
async function oldFarmer({ energy = 115, max = 180, uses = {} as Record<string, [string, number]> } = {}) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, level) values (?, ?, ?, 'fox', ?, ?, ?, 9)")
    .bind(farmId, `Oldie ${++players}`, `oldie ${players}`, NOW, energy, max)
    .run();
  for (const [id, [itemId, left]] of Object.entries(uses)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, 1) on conflict do update set quantity = quantity + 1").bind(farmId, itemId).run();
    await env.DB.prepare("insert into tools (id, farm_id, item_id, uses_left) values (?, ?, ?, ?)").bind(`${farmId}-${id}`, farmId, itemId, left).run();
  }
  return { cookie, farmId };
}
const row = (farmId: string) => env.DB.prepare("select energy, energy_max as max, energy_x10 as done from characters where farm_id = ?").bind(farmId).first();
const usesOf = async (farmId: string) =>
  Object.fromEntries((await env.DB.prepare("select id, uses_left as n from tools where farm_id = ?").bind(farmId).all<{ id: string; n: number }>()).results.map((t) => [t.id.slice(farmId.length + 1), t.n]));
const visit = (cookie: string, path = "/character") => call(app, "GET", `/api/v1/me${path}`, cookie);

describe("PLAYER-17: energy times ten, once for each farmer", () => {
  it("the first thing they do converts their energy and their Watering cans, and nothing else", async () => {
    const { cookie, farmId } = await oldFarmer({ uses: { can: ["watering-can", 40], best: ["necronium-watering-can", 550], pick: ["pickaxe", 40] } });
    const { character } = (await (await visit(cookie)).json()) as { character: { stats: { energy: unknown; health: unknown } } };
    expect(character.stats).toEqual({ energy: { current: 1150, max: 1800 }, health: { current: 10, max: 10 } });
    expect(await row(farmId)).toEqual({ energy: 1150, max: 1800, done: 1 });
    expect(await usesOf(farmId)).toEqual({ can: 400, best: 5500, pick: 40 });
  });

  it("only once, however often they come back, and with many requests at the same moment", async () => {
    const { cookie, farmId } = await oldFarmer({ uses: { can: ["stone-watering-can", 75] } });
    const answers = await Promise.all(["/character", "/inventory", "/plots", "/tools", "/skills"].map((p) => visit(cookie, p)));
    expect(answers[0]!.status).toBe(200);
    await visit(cookie);
    expect([await row(farmId), await usesOf(farmId)]).toEqual([{ energy: 1150, max: 1800, done: 1 }, { can: 750 }]);
  });

  it("before the action it came with, so the new costs meet the new energy", async () => {
    const { cookie, farmId } = await oldFarmer({ energy: 6 });
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'pickaxe', 1)").bind(farmId).run();
    expect((await call(app, "POST", "/api/v1/me/mining/swings", cookie, { tunnelId: "sproutstone-tunnel" })).status).toBe(200);
    expect(await row(farmId)).toEqual({ energy: 0, max: 1800, done: 1 });
  });

  it("a can never gets more uses than a new one has", async () => {
    const { cookie, farmId } = await oldFarmer({ uses: { can: ["watering-can", 750] } });
    await visit(cookie);
    expect(await usesOf(farmId)).toEqual({ can: 1000 });
  });

  it("a new character starts on the new numbers and isn't converted", async () => {
    const cookie = await signedInFarm();
    await call(app, "POST", "/api/v1/me/character", cookie, { userName: "FreshStart1", iconId: "fox" });
    const farmId = (await env.DB.prepare("select farm_id from characters where user_name = 'FreshStart1'").first<{ farm_id: string }>())!.farm_id;
    await visit(cookie);
    expect(await row(farmId)).toEqual({ energy: 1000, max: 1000, done: 1 });
  });

  it("one farmer's visit leaves the others as they were; an admin sees everyone in the new numbers", async () => {
    const [one, other] = [await oldFarmer(), await oldFarmer({ uses: { can: ["watering-can", 40] } })];
    await env.DB.prepare("insert into admins (farm_id, created_at) values (?, 0)").bind(one.farmId).run();
    await visit(one.cookie);
    expect([await row(other.farmId), await usesOf(other.farmId)]).toEqual([{ energy: 115, max: 180, done: 0 }, { can: 40 }]);
    for (const p of [one, other]) {
      const { player } = (await (await call(app, "GET", `/api/v1/admin/players/${p.farmId}`, one.cookie)).json()) as { player: { stats: { energy: number } } };
      expect(player.stats.energy).toBe(1150);
    }
  });

  it("the migration converts the Watering cans in guild chests, and only those", async () => {
    await env.DB.prepare("insert into guilds (id, name, code, master_farm_id, created_at) values ('chest', 'Chest', 'CHESTCAN', ?, 0)").bind((await oldFarmer()).farmId).run();
    for (const [id, item] of [["a", "watering-can"], ["b", "gold-watering-can"], ["c", "gold-axe"]]) await env.DB.prepare("insert into guild_chest_tools (id, guild_id, item_id, uses_left) values (?, 'chest', ?, 12)").bind(id, item).run();
    const { queries } = env.TEST_MIGRATIONS.find((m) => m.name.startsWith("0040"))!;
    await env.DB.prepare(queries.at(-1)!).run();
    expect((await env.DB.prepare("select id, uses_left as n from guild_chest_tools where guild_id = 'chest' order by id").all()).results).toEqual([{ id: "a", n: 120 }, { id: "b", n: 120 }, { id: "c", n: 12 }]);
  });
});
