import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { balance } from "../../src/shared/balance";
import { createApp } from "../../src/index";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/combat.md (server side). Gather dice and battle
// dice are separate streams: createApp(now, gatherDice, limiters, battleDice).

let fighters = 0;

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

/** An app whose gathers always miss (a d100 of 1), so each rolls for a monster, and whose battle dice are these raw values. */
function arena(...battleDice: number[]) {
  return createApp(() => NOW, picks(0), undefined, picks(...battleDice));
}

async function fighter(app: ReturnType<typeof createApp>, { health = 10 } = {}) {
  const cookie = await signedInFarm();
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `TidyTulip${700 + ++fighters}`, iconId: "fox" })).status).toBe(201);
  const farmId = await farmIdOf(cookie);
  // docs/design/town.md: every tool comes from a shop; this fighter has them all.
  for (const tool of ["axe", "sword", "fishing-pole", "pickaxe"]) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, 1)").bind(farmId, tool).run();
  }
  await env.DB.prepare("update characters set health = ? where farm_id = ?").bind(health, farmId).run();
  return { cookie, farmId };
}

async function state(farmId: string) {
  const c = await env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first<{ energy: number; health: number }>();
  const rows = await env.DB.prepare("select item_id, quantity from inventory where farm_id = ? and item_id not in ('gold', 'fishing-pole', 'pickaxe', 'axe', 'sword')").bind(farmId).all<{ item_id: string; quantity: number }>();
  return { energy: c!.energy, health: c!.health, ...Object.fromEntries(rows.results.map((r) => [r.item_id, r.quantity])) };
}

const GATHERS = [
  ["/api/v1/me/mining/swings", { tunnelId: "sproutstone-tunnel" }, "rattlebones", "sproutstone-tunnel"],
  ["/api/v1/me/fishing/casts", { spotId: "puddlewick-pond" }, "pond-serpent", "puddlewick-pond"],
  ["/api/v1/me/foraging/forages", { woodlandId: "blossomwood-grove" }, "sasquatch", "blossomwood-grove"],
] as const;

type Battle = { id: string; enemy: string; placeId: string; enemyHp: number; enemyHpMax: number; turn: number; status: string };
type Turn = { battle: Battle; events: unknown[]; stats: { energy: { current: number }; health: { current: number } }; items?: unknown };

async function startBattle(app: ReturnType<typeof createApp>, cookie: string, gather = 2) {
  const [path, body] = GATHERS[gather]!;
  const res = await call(app, "POST", path, cookie, body);
  expect(res.status).toBe(200);
  return ((await res.json()) as { battle: Battle }).battle;
}

const turn = (app: ReturnType<typeof createApp>, cookie: string, b: { id: string; turn: number }, action: string, requestId = crypto.randomUUID(), itemId?: string) =>
  call(app, "POST", "/api/v1/me/battle/turns", cookie, { battleId: b.id, turn: b.turn, requestId, action, itemId });

describe("GATHER-4, COMBAT-1: only a gather that finds nothing can start a battle", () => {
  it.each(GATHERS)("%s meets its own enemy; 8 energy once; no find", async (path, body, enemy, placeId) => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const res = await call(app, "POST", path, cookie, body);
    expect(res.status).toBe(200);
    const answer = (await res.json()) as Record<string, unknown>;
    expect(answer).toMatchObject({ roll: 0, battle: { enemy, placeId, enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active" } });
    expect("find" in answer ? answer.find : answer.catch).toBeNull();
    expect(await state(farmId)).toEqual({ energy: 92, health: 10 });
    const active = (await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()) as { battle: Battle };
    expect(active.battle).toEqual(answer.battle);
  });

  it("a miss with a d20 of 2 starts a battle; with a 3 it is just a miss", async () => {
    const low = arena(1);
    const { cookie: unlucky } = await fighter(low);
    expect((await startBattle(low, unlucky)).status).toBe("active");
    const app = arena(2);
    const { cookie, farmId } = await fighter(app);
    const answer = (await (await call(app, "POST", GATHERS[2][0], cookie, GATHERS[2][1])).json()) as Record<string, unknown>;
    expect(answer.battle).toBeUndefined();
    expect(answer).toMatchObject({ roll: 1, find: null });
    expect(await state(farmId)).toEqual({ energy: 92, health: 10 });
    expect(await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()).toEqual({ battle: null });
  });

  it.each(GATHERS)("%s: a find never starts one, whatever the d20 would be", async (path, body) => {
    const app = createApp(() => NOW, picks(99, 0), undefined, picks(0));
    const { cookie } = await fighter(app);
    const answer = (await (await call(app, "POST", path, cookie, body)).json()) as Record<string, unknown>;
    expect(answer.battle).toBeUndefined();
    expect("find" in answer ? answer.find : answer.catch).not.toBeNull();
    expect(await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()).toEqual({ battle: null });
  });

  it("a find is saved as usual", async () => {
    const app = createApp(() => NOW, picks(99, 0), undefined, picks(0));
    const { cookie, farmId } = await fighter(app);
    const answer = (await (await call(app, "POST", GATHERS[2][0], cookie, GATHERS[2][1])).json()) as Record<string, unknown>;
    expect(answer.battle).toBeUndefined();
    expect(answer.find).toEqual({ itemId: "oak-wood", quantity: 1 });
    expect(await state(farmId)).toEqual({ energy: 92, health: 10, "oak-wood": 1 });
    expect(await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()).toEqual({ battle: null });
  });

  it("a refused gather rolls nothing and starts nothing", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    await env.DB.prepare("update characters set energy = 5 where farm_id = ?").bind(farmId).run();
    expect((await call(app, "POST", GATHERS[2][0], cookie, GATHERS[2][1])).status).toBe(409);
    expect(await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()).toEqual({ battle: null });
  });
});

describe("COMBAT-3: one battle at a time", () => {
  it("TIME-4: gathers and sleep answer in_battle and change nothing; reading still works", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    await startBattle(app, cookie);
    for (const [path, body] of GATHERS) {
      const res = await call(app, "POST", path, cookie, body);
      expect(res.status).toBe(409);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe("in_battle");
    }
    const sleep = await call(app, "POST", "/api/v1/me/sleep", cookie);
    expect(sleep.status).toBe(409);
    expect(((await sleep.json()) as { error: { code: string } }).error.code).toBe("in_battle");
    expect(await state(farmId)).toEqual({ energy: 92, health: 10 });
    expect((await call(app, "GET", "/api/v1/me/inventory", cookie)).status).toBe(200);
  });

  it("two battles can't start at once", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const both = await Promise.all([call(app, "POST", GATHERS[2][0], cookie, GATHERS[2][1]), call(app, "POST", GATHERS[0][0], cookie, GATHERS[0][1])]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const n = await env.DB.prepare("select count(*) as n from battles where farm_id = ? and status = 'active'").bind(farmId).first<{ n: number }>();
    expect(n!.n).toBe(1);
    expect((await state(farmId)).energy).toBe(92);
  });

  it("after it ends, gathering and sleeping work again", async () => {
    const app = arena(0, 40); // a battle, then a run that escapes (docs/design/skills.md: a d100 of 41)
    const { cookie } = await fighter(app);
    const b = await startBattle(app, cookie);
    expect((await turn(app, cookie, b, "run")).status).toBe(200);
    expect((await call(app, "POST", "/api/v1/me/sleep", cookie)).status).toBe(200);
  });
});

describe("COMBAT-5, COMBAT-6, COMBAT-8, COMBAT-9, COMBAT-10: fighting to the end", () => {
  it("attack, the hit back, then the win: the drop once, health kept", async () => {
    // Battle dice: start (1), attack 4 (raw 2), hit back 2 (raw 1), attack 5 (raw 3).
    const app = arena(0, 2, 1, 3);
    const { cookie, farmId } = await fighter(app);
    let b = await startBattle(app, cookie);
    const first = (await (await turn(app, cookie, b, "attack")).json()) as Turn;
    expect(first.events).toEqual([
      { type: "you_hit", amount: 4 },
      { type: "enemy_hit", amount: 2 },
    ]);
    expect(first.battle).toMatchObject({ enemyHp: 2, turn: 1, status: "active" });
    expect(first.stats.health.current).toBe(8);
    b = first.battle;
    const second = (await (await turn(app, cookie, b, "attack")).json()) as Turn;
    expect(second.events).toEqual([
      { type: "you_hit", amount: 5 },
      { type: "won", drop: "tuft-of-fur" },
    ]);
    expect(second.battle).toMatchObject({ enemyHp: 0, turn: 2, status: "won" });
    expect(second.items).toEqual(expect.arrayContaining([{ itemId: "tuft-of-fur", quantity: 1 }]));
    expect(await state(farmId)).toEqual({ energy: 92, health: 8, "tuft-of-fur": 1 });
    expect(await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()).toEqual({ battle: null });
  });

  it("losing: 1 health and 0 energy; Peachies and items kept", async () => {
    // Start, attack 2 (raw 0), hit back 2 (raw 1) on 2 health.
    const app = arena(0, 0, 1);
    const { cookie, farmId } = await fighter(app, { health: 2 });
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'stone', 3)").bind(farmId).run();
    const b = await startBattle(app, cookie);
    const answer = (await (await turn(app, cookie, b, "attack")).json()) as Turn;
    expect(answer.events.at(-1)).toEqual({ type: "lost" });
    expect(answer.battle.status).toBe("lost");
    expect(await state(farmId)).toEqual({ energy: 0, health: 1, stone: 3 });
  });

  it("running away: no drop; a failed run gets hit", async () => {
    const app = arena(0, 39, 0, 40);
    const { cookie, farmId } = await fighter(app);
    let b = await startBattle(app, cookie);
    const fail = (await (await turn(app, cookie, b, "run")).json()) as Turn;
    expect(fail.events).toEqual([{ type: "no_escape" }, { type: "enemy_hit", amount: 1 }]);
    b = fail.battle;
    const away = (await (await turn(app, cookie, b, "run")).json()) as Turn;
    expect(away.events).toEqual([{ type: "escaped" }]);
    expect(away.battle.status).toBe("fled");
    expect(await state(farmId)).toEqual({ energy: 90, health: 9 }); // COMBAT-6: 1 for each try
  });

  it("COMBAT-6: Run still works at 0 energy", async () => {
    const app = arena(0, 40);
    const { cookie, farmId } = await fighter(app);
    const b = await startBattle(app, cookie);
    await env.DB.prepare("update characters set energy = 0 where farm_id = ?").bind(farmId).run();
    expect(((await (await turn(app, cookie, b, "run")).json()) as Turn).battle.status).toBe("fled");
    expect((await state(farmId)).energy).toBe(0);
  });
});

describe("COMBAT-5: no sword, no attack", () => {
  it("409 no_sword, no turn used, nothing rolled; Run still works", async () => {
    const app = arena(0, 40);
    const { cookie, farmId } = await fighter(app);
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'sword'").bind(farmId).run();
    const b = await startBattle(app, cookie);
    const res = await turn(app, cookie, b, "attack");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "no_sword", message: "You need a sword. Marnie Trinkett gives your first one free." } });
    expect(((await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()) as { battle: Battle }).battle.turn).toBe(0);
    const away = (await (await turn(app, cookie, b, "run")).json()) as Turn;
    expect(away.battle.status).toBe("fled");
  });
});

describe("COMBAT-7: items", () => {
  const EGGS = balance.food["scrambled-eggs"];
  const give = (farmId: string, n: number) => env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'scrambled-eggs', ?)").bind(farmId, n).run();

  it("food heals first, then the monster hits back; it takes one, uses the turn, and a repeat does nothing twice", async () => {
    const app = arena(0, 1); // the monster, then its hit: 2
    const { cookie, farmId } = await fighter(app, { health: 1 });
    await give(farmId, 2);
    const b = await startBattle(app, cookie);
    await env.DB.prepare("update characters set energy = 50 where farm_id = ?").bind(farmId).run(); // room for all it gives
    const id = crypto.randomUUID();
    const before = await state(farmId);
    const first = (await (await turn(app, cookie, b, "item", id, "scrambled-eggs")).json()) as Turn;
    expect(first.events).toEqual([{ type: "ate", itemId: "scrambled-eggs", ...EGGS }, { type: "enemy_hit", amount: 2 }]);
    expect(first.battle).toMatchObject({ turn: 1, status: "active", enemyHp: b.enemyHp });
    expect(first.items).toContainEqual({ itemId: "scrambled-eggs", quantity: 1 });
    const after = await state(farmId);
    expect(after).toEqual({ health: 1 + EGGS.health - 2, energy: before.energy + EGGS.energy, "scrambled-eggs": 1 });
    const again = (await (await turn(app, cookie, b, "item", id, "scrambled-eggs")).json()) as Turn;
    expect(again.events).toEqual(first.events);
    expect(again.items).toContainEqual({ itemId: "scrambled-eggs", quantity: 1 });
    expect(await state(farmId)).toEqual(after);
  });

  it("needs no Sword and wears none", async () => {
    const app = arena(0, 0);
    const { cookie, farmId } = await fighter(app, { health: 5 });
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'sword'").bind(farmId).run();
    await give(farmId, 1);
    const b = await startBattle(app, cookie);
    expect((await turn(app, cookie, b, "item", undefined, "scrambled-eggs")).status).toBe(200);
    expect((await state(farmId)).health).toBe(7);
  });

  it("COOK-5: none left, or full, is refused with no turn used", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const b = await startBattle(app, cookie);
    const code = async () => ((await (await turn(app, cookie, b, "item", undefined, "scrambled-eggs")).json()) as { error: { code: string } }).error.code;
    expect(await code()).toBe("no_usable_item");
    await give(farmId, 1);
    await env.DB.prepare("update characters set energy = energy_max where farm_id = ?").bind(farmId).run();
    expect(await code()).toBe("not_hungry");
    expect(await state(farmId)).toMatchObject({ "scrambled-eggs": 1, health: 10 });
  });

  it("COOK-5: Coffee with full energy is refused with no turn used, even when hurt", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app, { health: 5 });
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'coffee', 1)").bind(farmId).run();
    const b = await startBattle(app, cookie);
    await env.DB.prepare("update characters set energy = energy_max where farm_id = ?").bind(farmId).run();
    const res = await turn(app, cookie, b, "item", undefined, "coffee");
    expect(((await res.json()) as { error: { message: string } }).error.message).toBe("Your energy is full.");
    expect((await state(farmId)).health).toBe(5);
  });

  it("something that isn't food, or nothing named (old pages): 409 no_usable_item, no turn used", async () => {
    const app = arena(0);
    const { cookie } = await fighter(app);
    const b = await startBattle(app, cookie);
    const res = await turn(app, cookie, b, "item");
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("no_usable_item");
    expect(((await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()) as { battle: Battle }).battle.turn).toBe(0);
  });
});

describe("COMBAT-4: safe turns", () => {
  it("the same request twice gets the first answer, and nothing happens twice", async () => {
    const app = arena(0, 1, 1, 3, 1);
    const { cookie, farmId } = await fighter(app);
    const b = await startBattle(app, cookie);
    const id = crypto.randomUUID();
    const first = (await (await turn(app, cookie, b, "attack", id)).json()) as Turn;
    const again = await turn(app, cookie, b, "attack", id);
    expect(again.status).toBe(200);
    const repeat = (await again.json()) as Turn;
    expect({ battle: repeat.battle, events: repeat.events }).toEqual({ battle: first.battle, events: first.events });
    expect(await state(farmId)).toEqual({ energy: 92, health: 8 });
  });

  it("an old turn number gets stale_turn with the battle as it is", async () => {
    const app = arena(0, 1, 1);
    const { cookie } = await fighter(app);
    const b = await startBattle(app, cookie);
    await turn(app, cookie, b, "attack");
    const stale = await turn(app, cookie, b, "attack");
    expect(stale.status).toBe(409);
    const body = (await stale.json()) as { error: { code: string }; battle: Battle };
    expect(body.error.code).toBe("stale_turn");
    expect(body.battle.turn).toBe(1);
  });

  it("two turns at once: one counts, the other is stale", async () => {
    const app = arena(0, 1, 1, 1, 1);
    const { cookie, farmId } = await fighter(app);
    const b = await startBattle(app, cookie);
    const both = await Promise.all([turn(app, cookie, b, "attack"), turn(app, cookie, b, "attack")]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await state(farmId)).health).toBe(8);
  });

  it("a finished battle answers not_in_battle; someone else's battle is not found; bad input 400", async () => {
    const app = arena(0, 40);
    const { cookie } = await fighter(app);
    const b = await startBattle(app, cookie);
    await turn(app, cookie, b, "run");
    const done = await turn(app, cookie, { id: b.id, turn: 1 }, "attack");
    expect(done.status).toBe(409);
    expect(((await done.json()) as { error: { code: string } }).error.code).toBe("not_in_battle");
    const other = await fighter(app);
    expect((await turn(app, other.cookie, b, "attack")).status).toBe(404);
    for (const bad of [{}, { battleId: b.id, turn: 0, requestId: "x", action: "dance" }, { battleId: b.id, turn: -1, requestId: "x", action: "run" }, { battleId: b.id, turn: 0, requestId: "", action: "run" }]) {
      expect((await call(app, "POST", "/api/v1/me/battle/turns", cookie, bad)).status).toBe(400);
    }
    expect((await call(app, "POST", "/api/v1/me/battle/turns", cookie, "{")).status).toBe(400);
    expect((await call(app, "GET", "/api/v1/me/battle")).status).toBe(401);
  });

  it("deleting the character deletes its battles", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    await startBattle(app, cookie);
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    const n = await env.DB.prepare("select count(*) as n from battles where farm_id = ?").bind(farmId).first<{ n: number }>();
    expect(n!.n).toBe(0);
  });
});
