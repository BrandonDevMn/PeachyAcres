import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/bonfire.md (server side).

const app = createApp(() => NOW, () => 0);
const BONFIRE = "/api/v1/me/bonfire";
const COST = { "wood-planks": 25, gold: 25 };
let players = 0;

async function farmer(items: Record<string, number>) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, health, health_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, 0, 100, 10, 10, 0, 1)")
    .bind(farmId, `Ember ${++players}`, `ember ${players}`, NOW)
    .run();
  for (const [id, n] of Object.entries(items)) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, id, n).run();
  return { cookie, farmId };
}
async function bag(farmId: string) {
  const { results } = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ?").bind(farmId).all<{ item_id: string; quantity: number }>();
  return Object.fromEntries(results.map((r) => [r.item_id, r.quantity]));
}

describe("FIRE-1: Walter builds one bonfire", () => {
  it("for Wood Planks and Peachies, once, whatever the taps, with no energy at all (FIRE-2)", async () => {
    const { cookie, farmId } = await farmer({ "wood-planks": 60, gold: 70 });
    expect(await (await call(app, "GET", BONFIRE, cookie)).json()).toEqual({ built: false, cost: COST });
    const answers = await Promise.all([0, 1].map(() => call(app, "POST", BONFIRE, cookie)));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await answers.find((r) => r.status === 409)!.json()).toEqual({ error: { code: "already_have", message: "You already have a bonfire." } });
    expect(await answers.find((r) => r.status === 201)!.json()).toMatchObject({ built: true, items: expect.arrayContaining([{ itemId: "wood-planks", quantity: 35 }]) });
    expect(await bag(farmId)).toEqual({ "wood-planks": 35, gold: 45 });
    expect(await (await call(app, "GET", BONFIRE, cookie)).json()).toEqual({ built: true, cost: COST });
  });

  it("refusals change nothing: short of either, and no character", async () => {
    const { cookie, farmId } = await farmer({ "wood-planks": 24, gold: 25 });
    expect(await (await call(app, "POST", BONFIRE, cookie)).json()).toEqual({ error: { code: "not_enough", message: "You need 1 more Wood Planks." } });
    expect(await bag(farmId)).toEqual({ "wood-planks": 24, gold: 25 });
    expect(await (await call(app, "GET", BONFIRE, cookie)).json()).toMatchObject({ built: false });
    expect((await call(app, "POST", BONFIRE, await signedInFarm())).status).toBe(404);
  });
});
