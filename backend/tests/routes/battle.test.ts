import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { balance } from "../../src/shared/balance";
import { resolveTurn } from "../../src/game/battle";
import { isWeakTo, spellInfo } from "../../src/shared/magic";
import { toolInfo } from "../../src/shared/tools";
import { createApp } from "../../src/index";
import { NOW, call, picks, putInBattle, signedInFarm } from "../helpers/session";

// Covers docs/design/combat.md (server side). Gather dice and battle
// dice are separate streams: createApp(now, gatherDice, limiters, battleDice).

let fighters = 0;

async function farmIdOf(cookie: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cookie.split("=")[1]!));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const row = await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(hash).first<{ farm_id: string }>();
  return row!.farm_id;
}

/** An app whose gathers always miss (a d100 of 1), and whose battle dice are these raw values. */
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

const turn = (app: ReturnType<typeof createApp>, cookie: string, b: { id: string; turn: number }, action: string, requestId = crypto.randomUUID(), itemId?: string) =>
  call(app, "POST", "/api/v1/me/battle/turns", cookie, { battleId: b.id, turn: b.turn, requestId, action, itemId });

describe("GATHER-4, COMBAT-1: gathering starts no battle", () => {
  it.each(GATHERS)("%s: a miss is just a miss, whatever the battle dice say", async (path, body) => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const answer = (await (await call(app, "POST", path, cookie, body)).json()) as Record<string, unknown>;
    expect(answer).toMatchObject({ roll: 1, finds: [] });
    expect(answer.battle).toBeUndefined();
    expect(await state(farmId)).toEqual({ energy: 940, health: 10 });
    expect(await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()).toEqual({ battle: null });
  });

  it("one already under way can still be read and finished", async () => {
    const app = arena(40);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    expect(await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()).toEqual({ battle: b });
    expect(((await (await turn(app, cookie, b, "run")).json()) as Turn).battle.status).toBe("fled");
  });
});

describe("COMBAT-3: one battle at a time", () => {
  it("TIME-4: gathers and sleep answer in_battle and change nothing; reading still works", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    await putInBattle(farmId);
    for (const [path, body] of GATHERS) {
      const res = await call(app, "POST", path, cookie, body);
      expect(res.status).toBe(409);
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe("in_battle");
    }
    const sleep = await call(app, "POST", "/api/v1/me/sleep", cookie);
    expect(sleep.status).toBe(409);
    expect(((await sleep.json()) as { error: { code: string } }).error.code).toBe("in_battle");
    expect(await state(farmId)).toEqual({ energy: 1000, health: 10 });
    expect((await call(app, "GET", "/api/v1/me/inventory", cookie)).status).toBe(200);
  });

  it("after it ends, gathering and sleeping work again", async () => {
    const app = arena(40); // a run that escapes (docs/design/skills.md: a d100 of 41)
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    expect((await turn(app, cookie, b, "run")).status).toBe(200);
    expect((await call(app, "POST", "/api/v1/me/sleep", cookie)).status).toBe(200);
  });
});

describe("COMBAT-5, COMBAT-6, COMBAT-8, COMBAT-9, COMBAT-10: fighting to the end", () => {
  it("attack, the hit back, then the win: the drop once, health kept", async () => {
    // Battle dice: it hits (raw 0) for 4 (raw 3); no recharge (raw 1), a hit (raw 0) back for 2 (raw 1); a hit for 5 (raw 4).
    const app = arena(0, 3, 1, 0, 1, 0, 4);
    const { cookie, farmId } = await fighter(app);
    let b: Battle = await putInBattle(farmId);
    const first = (await (await turn(app, cookie, b, "attack")).json()) as Turn;
    expect(first.events).toEqual([
      { type: "you_hit", amount: 4 },
      { type: "enemy_hit", amount: 2, move: "big-swat" },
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
    expect(await state(farmId)).toEqual({ energy: 880, health: 8, "tuft-of-fur": 1 }); // COMBAT-12: 6 an Attack
    expect(await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()).toEqual({ battle: null });
  });

  it("losing: 1 health and 0 energy; Peachies and items kept", async () => {
    // A miss (raw 99), then a hit back for 2 (raw 1) on 2 health.
    const app = arena(99, 1, 0, 1);
    const { cookie, farmId } = await fighter(app, { health: 2 });
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'stone', 3)").bind(farmId).run();
    const b = await putInBattle(farmId);
    const answer = (await (await turn(app, cookie, b, "attack")).json()) as Turn;
    expect(answer.events.at(-1)).toEqual({ type: "lost" });
    expect(answer.battle.status).toBe("lost");
    expect(await state(farmId)).toEqual({ energy: 0, health: 1, stone: 3 });
  });

  it("COMBAT-6: Run always works: no drop, no hit, no energy, no XP and no wear", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    const xp = () => env.DB.prepare("select xp from skills where farm_id = ? and skill = 'combat'").bind(farmId).first();
    const away = (await (await turn(app, cookie, b, "run")).json()) as Turn;
    expect(away.events).toEqual([{ type: "escaped" }]);
    expect(away.battle).toMatchObject({ status: "fled", enemyHp: 6 });
    expect(await state(farmId)).toEqual({ energy: 1000, health: 10 });
    expect(await xp()).toBeNull();
    expect(await env.DB.prepare("select 1 from tools where farm_id = ? and uses_left < 100").bind(farmId).first()).toBeNull();
  });

  it("COMBAT-12: an Attack takes the Sword's energy; with less, 409 and no turn", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId, "sasquatch", 50);
    await env.DB.prepare("update characters set energy = 110 where farm_id = ?").bind(farmId).run();
    expect((await turn(app, cookie, b, "attack")).status).toBe(200);
    expect(await state(farmId)).toEqual({ energy: 50, health: 9 });
    const res = await turn(app, cookie, { id: b.id, turn: 1 }, "attack");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "too_tired_to_attack", message: "Too tired to attack. You need 60 energy." } });
    expect(await state(farmId)).toEqual({ energy: 50, health: 9 });
    expect(toolInfo("sword")!.energyPerGo).toBe(balance.skills.toolEnergy.wooden); // SKILL-16
  });

  it("COMBAT-6: Run still works at 0 energy", async () => {
    const app = arena(40);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    await env.DB.prepare("update characters set energy = 0 where farm_id = ?").bind(farmId).run();
    expect(((await (await turn(app, cookie, b, "run")).json()) as Turn).battle.status).toBe("fled");
    expect((await state(farmId)).energy).toBe(0);
  });
});

describe("COMBAT-5: no sword, no attack", () => {
  it("409 no_sword, no turn used, nothing rolled; Run still works", async () => {
    const app = arena(40);
    const { cookie, farmId } = await fighter(app);
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'sword'").bind(farmId).run();
    const b = await putInBattle(farmId);
    const res = await turn(app, cookie, b, "attack");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "no_sword", message: "You need a sword. Marnie Trinkett gives your first one free." } });
    expect(((await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()) as { battle: Battle }).battle.turn).toBe(0);
    const away = (await (await turn(app, cookie, b, "run")).json()) as Turn;
    expect(away.battle.status).toBe("fled");
  });
});

describe("COMBAT-19, COMBAT-20: spell scrolls", () => {
  const give = (farmId: string, n: number) => env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'firebolt-scroll', ?)").bind(farmId, n).run();
  const xp = async (farmId: string) => (await env.DB.prepare("select gained as xp from skills where farm_id = ? and skill = 'combat'").bind(farmId).first<{ xp: number }>())?.xp ?? 0;

  it("a Firebolt has a Wooden Sword's numbers, and is fire", () => {
    const sword = toolInfo("sword")!;
    expect(spellInfo("firebolt-scroll")).toEqual({ itemId: "firebolt-scroll", name: "Firebolt", type: "fire", energy: sword.energyPerGo, damageDie: balance.combat.swordDie, attackBonus: sword.attackBonus, damageBonus: sword.damageBonus });
    expect([spellInfo("paper"), spellInfo(undefined)]).toEqual([null, null]);
  });

  it("casts with no Sword: a hit, one scroll, 60 energy, 10 XP, then the monster's turn; a repeat does nothing twice", async () => {
    const app = arena(0, 3, 1, 99); // hits, for 4; no recharge, and it misses
    const { cookie, farmId } = await fighter(app);
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'sword'").bind(farmId).run();
    await give(farmId, 2);
    const b = await putInBattle(farmId, "sasquatch", 50);
    const id = crypto.randomUUID();
    const first = (await (await turn(app, cookie, b, "item", id, "firebolt-scroll")).json()) as Turn;
    expect(first.events).toEqual([{ type: "you_hit", amount: 4, spell: "firebolt-scroll" }, { type: "enemy_miss", move: "big-swat" }]);
    expect(first.battle).toMatchObject({ enemyHp: 46, turn: 1 });
    expect(first.items).toContainEqual({ itemId: "firebolt-scroll", quantity: 1 });
    expect(await state(farmId)).toEqual({ energy: 940, health: 10, "firebolt-scroll": 1 });
    expect(await xp(farmId)).toBe(10);
    const again = (await (await turn(app, cookie, b, "item", id, "firebolt-scroll")).json()) as Turn;
    expect([again.events, again.items]).toEqual([first.events, first.items]);
    expect(await state(farmId)).toEqual({ energy: 940, health: 10, "firebolt-scroll": 1 });
  });

  it("a miss uses it up too, and wears no Sword; a hit can win", async () => {
    const miss = arena(99, 1, 99);
    const a = await fighter(miss);
    await give(a.farmId, 1);
    const lost = (await (await turn(miss, a.cookie, await putInBattle(a.farmId), "item", undefined, "firebolt-scroll")).json()) as Turn;
    expect(lost.events[0]).toEqual({ type: "you_miss", spell: "firebolt-scroll" });
    expect(await state(a.farmId)).toEqual({ energy: 940, health: 10 });
    expect(await env.DB.prepare("select 1 from tools where farm_id = ? and item_id = 'sword' and uses_left < 100").bind(a.farmId).first()).toBeNull();
    const win = arena(0, 5);
    const w = await fighter(win);
    await give(w.farmId, 1);
    const won = (await (await turn(win, w.cookie, await putInBattle(w.farmId), "item", undefined, "firebolt-scroll")).json()) as Turn;
    expect(won.events).toEqual([{ type: "you_hit", amount: 6, spell: "firebolt-scroll" }, { type: "won", drop: "tuft-of-fur" }]);
  });

  it("with none, or too tired, no turn is used", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    const error = async () => ((await (await turn(app, cookie, b, "item", undefined, "firebolt-scroll")).json()) as { error: unknown }).error;
    expect(await error()).toEqual({ code: "no_usable_item", message: "You have no Firebolt Scroll." });
    await give(farmId, 1);
    await env.DB.prepare("update characters set energy = 59 where farm_id = ?").bind(farmId).run();
    expect(await error()).toEqual({ code: "too_tired_to_attack", message: "Too tired to cast Firebolt. You need 60 energy." });
    expect(await state(farmId)).toEqual({ energy: 59, health: 10, "firebolt-scroll": 1 });
  });

  it("COMBAT-20: fire does double to a monster weak to it, and nobody is for now", () => {
    expect([balance.combat.weakTimes, balance.combat.weakTo]).toEqual([2, {}]);
    expect(isWeakTo("sasquatch", "fire")).toBe(false);
    expect(isWeakTo("sasquatch", "fire", { sasquatch: ["fire"] })).toBe(true);
    const weakTo = balance.combat.weakTo as Record<string, string[]>;
    const cast = () => resolveTurn({ enemy: "sasquatch", enemyHp: 50, health: 10, level: 1 }, { cast: spellInfo("firebolt-scroll")! }, picks(0, 3, 1, 99), { skill: 1, sword: null, armor: 0 });
    weakTo.sasquatch = ["fire"];
    try {
      expect(cast()).toMatchObject({ enemyHp: 42, events: [{ type: "you_hit", amount: 8, weak: true }, {}] });
    } finally {
      delete weakTo.sasquatch;
    }
    expect(cast()).toMatchObject({ enemyHp: 46 });
  });
});

describe("COMBAT-7: items", () => {
  const EGGS = balance.food["scrambled-eggs"];
  const give = (farmId: string, n: number) => env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'scrambled-eggs', ?)").bind(farmId, n).run();

  it("food heals first, then the monster hits back; it takes one, uses the turn, and a repeat does nothing twice", async () => {
    const app = arena(1); // no recharge, and its hit: 2
    const { cookie, farmId } = await fighter(app, { health: 1 });
    await give(farmId, 2);
    const b = await putInBattle(farmId);
    await env.DB.prepare("update characters set energy = 500 where farm_id = ?").bind(farmId).run(); // room for all it gives
    const id = crypto.randomUUID();
    const before = await state(farmId);
    const first = (await (await turn(app, cookie, b, "item", id, "scrambled-eggs")).json()) as Turn;
    expect(first.events).toEqual([{ type: "ate", itemId: "scrambled-eggs", ...EGGS }, { type: "enemy_hit", amount: 2, move: "big-swat" }]);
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
    const app = arena(0);
    const { cookie, farmId } = await fighter(app, { health: 5 });
    await env.DB.prepare("delete from inventory where farm_id = ? and item_id = 'sword'").bind(farmId).run();
    await give(farmId, 1);
    const b = await putInBattle(farmId);
    expect((await turn(app, cookie, b, "item", undefined, "scrambled-eggs")).status).toBe(200);
    expect((await state(farmId)).health).toBe(7);
  });

  it("COOK-5: none left, or full, is refused with no turn used", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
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
    const b = await putInBattle(farmId);
    await env.DB.prepare("update characters set energy = energy_max where farm_id = ?").bind(farmId).run();
    const res = await turn(app, cookie, b, "item", undefined, "coffee");
    expect(((await res.json()) as { error: { message: string } }).error.message).toBe("Your energy is full.");
    expect((await state(farmId)).health).toBe(5);
  });

  it("something that isn't food, or nothing named (old pages): 409 no_usable_item, no turn used", async () => {
    const app = arena(0);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    const res = await turn(app, cookie, b, "item");
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("no_usable_item");
    expect(((await (await call(app, "GET", "/api/v1/me/battle", cookie)).json()) as { battle: Battle }).battle.turn).toBe(0);
  });
});

describe("COMBAT-16: armor", () => {
  const usesOf = async (farmId: string) => (await env.DB.prepare("select uses_left as n from tools where farm_id = ? and item_id like '%armor'").bind(farmId).first<{ n: number }>())?.n;
  const wearing = async (farmId: string, itemId: string) => void (await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, 1)").bind(farmId, itemId).run());

  it("takes damage off a hit and wears 1 use; a miss wears none, and Run neither", async () => {
    // Miss, then a weak hit for 4 less 2; then two misses.
    const app = arena(99, 1, 0, 3, 99, 1, 99);
    const { cookie, farmId } = await fighter(app);
    await wearing(farmId, "stone-armor");
    const b = await putInBattle(farmId);
    const first = (await (await turn(app, cookie, b, "attack")).json()) as Turn;
    expect(first.events[1]).toEqual({ type: "enemy_hit", amount: 2, move: "big-swat" });
    expect(await usesOf(farmId)).toBe(149);
    await turn(app, cookie, first.battle, "attack");
    expect(await usesOf(farmId)).toBe(149);
  });

  it("breaks on its last use, together with a Sword on its last", async () => {
    const app = arena(99, 1, 0, 3);
    const { cookie, farmId } = await fighter(app);
    await wearing(farmId, "stone-armor");
    await env.DB.prepare("update inventory set item_id = 'stone-sword' where farm_id = ? and item_id = 'sword'").bind(farmId).run();
    const b = await putInBattle(farmId);
    await turn(app, cookie, b, "attack"); // both have rows now
    await env.DB.prepare("update tools set uses_left = 1 where farm_id = ?").bind(farmId).run();
    const last = (await (await turn(app, cookie, { id: b.id, turn: 1 }, "attack")).json()) as Turn & { broke?: string; brokeToo?: string };
    expect([last.broke, last.brokeToo]).toEqual(["stone-sword", "stone-armor"]);
    expect(await env.DB.prepare("select 1 from inventory where farm_id = ? and item_id in ('stone-sword', 'stone-armor')").bind(farmId).first()).toBeNull();
  });
});

describe("COMBAT-4: safe turns", () => {
  it("the same request twice gets the first answer, and nothing happens twice", async () => {
    const app = arena(1, 1, 3, 1);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    const id = crypto.randomUUID();
    const first = (await (await turn(app, cookie, b, "attack", id)).json()) as Turn;
    const again = await turn(app, cookie, b, "attack", id);
    expect(again.status).toBe(200);
    const repeat = (await again.json()) as Turn;
    expect({ battle: repeat.battle, events: repeat.events }).toEqual({ battle: first.battle, events: first.events });
    expect(await state(farmId)).toEqual({ energy: 940, health: 8 });
  });

  it("an old turn number gets stale_turn with the battle as it is", async () => {
    const app = arena(1, 1);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    await turn(app, cookie, b, "attack");
    const stale = await turn(app, cookie, b, "attack");
    expect(stale.status).toBe(409);
    const body = (await stale.json()) as { error: { code: string }; battle: Battle };
    expect(body.error.code).toBe("stale_turn");
    expect(body.battle.turn).toBe(1);
  });

  it("two turns at once: one counts, the other is stale", async () => {
    const app = arena(1, 1, 1, 1);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
    const both = await Promise.all([turn(app, cookie, b, "attack"), turn(app, cookie, b, "attack")]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await state(farmId)).health).toBe(8);
  });

  it("a finished battle answers not_in_battle; someone else's battle is not found; bad input 400", async () => {
    const app = arena(40);
    const { cookie, farmId } = await fighter(app);
    const b = await putInBattle(farmId);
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
    await putInBattle(farmId);
    expect((await call(app, "DELETE", "/api/v1/me", cookie)).status).toBe(204);
    const n = await env.DB.prepare("select count(*) as n from battles where farm_id = ?").bind(farmId).first<{ n: number }>();
    expect(n!.n).toBe(0);
  });
});
