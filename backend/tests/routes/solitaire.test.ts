import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/ux/solitaire.md SOLI-17 to SOLI-19 (server side).

const WIN = "/api/v1/me/solitaire/wins";
const app = createApp(() => NOW);
let players = 0;

async function farmer(gold = 0) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  await env.DB.prepare("insert into characters (farm_id, user_name, user_name_key, icon_id, created_at, energy, energy_max, day_count, energy_x10) values (?, ?, ?, 'fox', ?, 0, 100, 0, 1)")
    .bind(farmId, `Dealer ${++players}`, `dealer ${players}`, NOW)
    .run();
  if (gold) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'gold', ?)").bind(farmId, gold).run();
  return { cookie, farmId };
}
const goldOf = async (farmId: string) => (await env.DB.prepare("select quantity from inventory where farm_id = ? and item_id = 'gold'").bind(farmId).first<{ quantity: number }>())?.quantity ?? 0;

describe("SOLI-17: a win pays", () => {
  it("5 Peachies, with no energy at all, as often as you win", async () => {
    expect(balance.solitaire.winGold).toBe(5);
    const { cookie, farmId } = await farmer();
    const res = await call(app, "POST", WIN, cookie, { gameId: "one" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ goldWon: 5, items: [{ itemId: "gold", quantity: 5 }] });
    for (const gameId of ["two", "three", "four"]) expect((await call(app, "POST", WIN, cookie, { gameId })).status).toBe(200);
    expect(await goldOf(farmId)).toBe(20);
  });
});

describe("SOLI-19: a repeated call can't pay twice", () => {
  it("two claims at once, and one later, pay once; another player's same name is their own", async () => {
    const { cookie, farmId } = await farmer(3);
    const both = await Promise.all([call(app, "POST", WIN, cookie, { gameId: "g" }), call(app, "POST", WIN, cookie, { gameId: "g" })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await (await call(app, "POST", WIN, cookie, { gameId: "g" })).json()).toEqual({ error: { code: "game_over", message: "This game is over." } });
    expect(await goldOf(farmId)).toBe(8);
    const other = await farmer();
    expect((await call(app, "POST", WIN, other.cookie, { gameId: "g" })).status).toBe(200);
  });

  it("a game with no proper name, or no character yet, pays nothing", async () => {
    const { cookie, farmId } = await farmer();
    for (const body of [undefined, {}, { gameId: 7 }, { gameId: "" }, { gameId: "x".repeat(65) }]) expect((await call(app, "POST", WIN, cookie, body)).status).toBe(400);
    expect(await goldOf(farmId)).toBe(0);
    expect((await call(app, "POST", WIN, await signedInFarm(), { gameId: "g" })).status).toBe(404);
  });
});
