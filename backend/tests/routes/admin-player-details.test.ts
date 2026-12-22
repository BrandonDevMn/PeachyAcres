import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { SESSION_TTL_MS } from "../../src/auth/rules";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/admin.md (server side).

const app = createApp(() => NOW);
let made = 0;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const json = async (res: Response) => (await res.json()) as Record<string, any>;

async function player(admin = false) {
  const cookie = await signedInFarm();
  const farmId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
  const name = `Detail${++made}`;
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: name, iconId: "fox" })).status).toBe(201);
  if (admin) await env.DB.prepare("insert into admins (farm_id, created_at) values (?, 0)").bind(farmId).run();
  return { cookie, farmId, name };
}

describe("ADMIN-4: everything about a player, read-only", () => {
  it("level, skills, plots, barns, coops, dogs, battle, blackjack and letters", async () => {
    const boss = await player(true);
    const pal = await player();
    const id = pal.farmId;
    await env.DB.prepare("update characters set level = 2, plots = 2, barns = 1, coops = 1, dog_beds = 2, day_count = 12 where farm_id = ?").bind(id).run();
    await env.DB.prepare("insert into skills (farm_id, skill, xp) values (?, 'mining', 30)").bind(id).run();
    await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 1, 'strawberry', 0, 10, 11)").bind(id).run();
    await env.DB.prepare("insert into plot_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 12, 'strawberry', 0, 3, 12)").bind(id).run();
    await env.DB.prepare("insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day) values (?, 5, 'pumpkin', 0, 2, 5)").bind(id).run(); // withered: not shown, not deleted
    await env.DB.prepare("insert into cows (id, farm_id, barn, stall, name, fed_day, created_at) values ('cow-d', ?, 1, 1, 'Bessie', 12, 0)").bind(id).run();
    await env.DB.prepare("insert into chickens (id, farm_id, coop, nest, name, created_at) values ('hen-d', ?, 1, 2, 'Peep', 0)").bind(id).run();
    await env.DB.prepare("insert into dogs (id, farm_id, bed, name, coat, adventure_day, created_at) values ('dog-d', ?, 2, 'Biscuit', 'black-tan', 12, 0)").bind(id).run();
    await env.DB.prepare("insert into battles (id, farm_id, enemy, place_id, enemy_hp, enemy_hp_max, turn, status, created_at, updated_at) values ('b-d', ?, 'sasquatch', 'blossomwood-grove', 4, 6, 2, 'active', 0, 0)").bind(id).run();
    await env.DB.prepare(
      "insert into blackjack_hands (id, farm_id, deck, player, dealer, status, turn, created_at) values ('h-d', ?, '[]', ?, ?, 'active', 1, 0)",
    )
      .bind(id, JSON.stringify([{ rank: "10", suit: "hearts" }, { rank: "6", suit: "clubs" }]), JSON.stringify([{ rank: "K", suit: "spades" }, { rank: "7", suit: "hearts" }]))
      .run();
    await env.DB.prepare("insert into mail (id, farm_id, place, item_id, quantity, week_start, created_at) values ('m-d', ?, 1, 'gold', 5, 0, 0)").bind(id).run();

    const res = await call(app, "GET", `/api/v1/admin/players/${id}`, boss.cookie);
    expect(res.status).toBe(200);
    const { details, player: p } = await json(res);
    expect(p.level).toBe(2);
    expect(details.level).toBe(2);
    expect(details.levelProgress).toEqual({ sum: 8, next: 10 }); // Mining 3, the rest 1
    expect(details.skills.find((s: { skill: string }) => s.skill === "mining")).toEqual({ skill: "mining", level: 3, xp: 0, xpToNext: 30, chance: 52 });
    expect(details.skills).toHaveLength(6);
    expect(details.plots.map((x: { plot: number }) => x.plot)).toEqual([1, 2]);
    expect(details.plots[0].slots[0]).toMatchObject({ slot: 1, crop: "strawberry", ripe: true });
    expect(details.plots[0].slots[4].crop).toBeNull();
    expect(details.plots[1].slots[1]).toMatchObject({ slot: 2, crop: "strawberry", wateredToday: true, ripe: false });
    expect(details.barns).toEqual([{ barn: 1, stalls: [{ id: "cow-d", name: "Bessie", fed: true, milkedToday: false }, null, null, null], trough: 0 }]);
    expect(details.coops[0].nests[1]).toEqual({ id: "hen-d", name: "Peep", fed: false, gatheredToday: false });
    const biscuit = { id: "dog-d", name: "Biscuit", coat: "black-tan", wentToday: true, fed: false, trough: 0 };
    expect(details.kennels).toEqual([{ kennel: 1, dogs: [null, biscuit, null, null], trough: 0 }, { kennel: 2, dogs: [null, null, null, null], trough: 0 }]);
    expect(details.dogs).toHaveLength(8); // BE-7: the spots, for pages loaded before kennels
    expect(details.dogs[1]).toEqual({ bed: 2, dog: biscuit });
    expect(details.battle).toMatchObject({ enemy: "sasquatch", enemyHp: 4, enemyHpMax: 6, status: "active" });
    expect(details.blackjack).toMatchObject({ playerTotal: 16, dealerTotal: 10, dealer: [{ rank: "K", suit: "spades" }, null] });
    expect(details.letters).toBe(1);
    // Read-only: the withered pumpkin is still stored.
    expect(await env.DB.prepare("select count(*) as n from field_slots where farm_id = ? and slot = 5").bind(id).first<{ n: number }>()).toEqual({ n: 1 });
  });

  it("a farm without a character has no details; a fresh player's are empty", async () => {
    const boss = await player(true);
    const bare = await signedInFarm();
    const bareId = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(bare.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
    expect((await json(await call(app, "GET", `/api/v1/admin/players/${bareId}`, boss.cookie))).details).toBeNull();
    const fresh = await player();
    expect((await json(await call(app, "GET", `/api/v1/admin/players/${fresh.farmId}`, boss.cookie))).details).toMatchObject({
      level: 1,
      levelProgress: { sum: 6, next: 10 },
      barns: [],
      coops: [],
      dogs: [],
      battle: null,
      blackjack: null,
      letters: 0,
    });
  });

  it("a Bag change answers with the details too (AC-4: still logged)", async () => {
    const boss = await player(true);
    const pal = await player();
    const body = await json(await call(app, "POST", `/api/v1/admin/players/${pal.farmId}/items`, boss.cookie, { itemId: "gold", change: 5 }));
    expect(body.details.level).toBe(1);
    expect(await env.DB.prepare("select count(*) as n from admin_log where player_farm_id = ?").bind(pal.farmId).first<{ n: number }>()).toEqual({ n: 1 });
  });
});

describe("ADMIN-3: the list is last played first", () => {
  it("most recent first, never-played at the bottom", async () => {
    const boss = await player(true);
    const early = await player();
    const late = await player();
    await env.DB.prepare("update sessions set expires_at = ? where farm_id = ?").bind(NOW - 5_000_000 + SESSION_TTL_MS, early.farmId).run();
    await env.DB.prepare("update sessions set expires_at = ? where farm_id = ?").bind(NOW - 1_000 + SESSION_TTL_MS, late.farmId).run();
    const never = await player();
    await env.DB.prepare("delete from sessions where farm_id = ?").bind(never.farmId).run();
    const { players } = await json(await call(app, "GET", "/api/v1/admin/players?q=detail", boss.cookie));
    const order = players.map((p: { id: string }) => p.id);
    expect(order.indexOf(late.farmId)).toBeLessThan(order.indexOf(early.farmId));
    expect(order.at(-1)).toBe(never.farmId);
    expect(players.find((p: { id: string }) => p.id === late.farmId).lastPlayedAt).toBe(NOW - 1_000);
  });
});
