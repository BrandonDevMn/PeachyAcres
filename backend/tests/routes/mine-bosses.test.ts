import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { openFight, resolveTurn } from "../../src/game/battle";
import migration from "../../migrations/0033_mine_bosses.sql?raw";
import { hashToken } from "../../src/auth/session";
import { stageGain, stageView } from "../../src/game/stages";
import { createApp } from "../../src/index";
import { balance } from "../../src/shared/balance";
import { BOSSES, type BossId } from "../../src/shared/bosses";
import { MONSTER_MOVES, monsterStats } from "../../src/shared/combat";
import { stageAt } from "../../src/shared/stages";
import type { Battle, BattleTurnResponse, BossFightResponse } from "../../src/shared/types";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/mine-bosses.md (server side), and STAGE-10.

let made = 0;
/** Every gather finds everything; the battle dice are given (a d20 each for who goes first, then the attacks). */
const mine = (...dice: number[]) => createApp(() => NOW, (sides) => sides - 1, undefined, picks(...dice));
const SWINGS = "/api/v1/me/mining/swings";
const FIGHTS = "/api/v1/me/mining/bosses/fights";

async function miner(app: ReturnType<typeof createApp>, catches: number, { cleared = 0, sword = "sword" as string | null } = {}) {
  const cookie = await signedInFarm();
  const { farm_id: farmId } = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!;
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `BossFox${800 + ++made}`, iconId: "fox" })).status).toBe(201);
  await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'pickaxe', 1)").bind(farmId).run();
  if (sword) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, 1)").bind(farmId, sword).run();
  if (catches) await env.DB.prepare("insert into stages (farm_id, skill, season, catches) values (?, 'mining', 0, ?)").bind(farmId, catches).run();
  if (cleared) await env.DB.prepare("insert into mine_bosses (farm_id, cleared) values (?, ?)").bind(farmId, cleared).run();
  const swing = async (stage?: number) => (await call(app, "POST", SWINGS, cookie, { tunnelId: "pebblepick-tunnel", ...(stage ? { stage: stageAt(stage) } : {}) })).json() as Promise<Record<string, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any -- checked field by field
  const fight = (boss: unknown) => call(app, "POST", FIGHTS, cookie, { boss });
  const start = async (boss: BossId) => ((await (await fight(boss)).json()) as BossFightResponse).battle;
  const attack = async (b: Battle, requestId = crypto.randomUUID(), action = "attack") =>
    (await (await call(app, "POST", "/api/v1/me/battle/turns", cookie, { battleId: b.id, turn: b.turn, requestId, action })).json()) as BattleTurnResponse;
  const weaken = (b: Battle) => env.DB.prepare("update battles set enemy_hp = 1 where id = ?").bind(b.id).run();
  const stage = async () => ((await (await call(app, "GET", "/api/v1/me/stages", cookie)).json()) as { stages: Record<string, unknown>[] }).stages.find((s) => s.skill === "mining")!;
  const stats = () => env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first();
  return { cookie, farmId, swing, fight, start, attack, weaken, stage, stats };
}
const waiting = (stage: number) => ({ skill: "mining", ...stageAt(stage), catches: 10, needed: 10, bossWaiting: true });

describe("BOSS-1, BOSS-7: the eight", () => {
  it("one every ten stages from 10 to 80, in the user's order, each with its own item", () => {
    expect(BOSSES.map((b) => [balance.bosses[b.id].stage, b.name, b.drop])).toEqual([
      [10, "Hissy Fitz", "shed-snakeskin"],
      [20, "Rusty Hinges", "iron-heart"],
      [30, "Scorchibald", "ember-scale"],
      [40, "Seymour Lots", "diamond-monocle"],
      [50, "Sir Mortimer Gloom", "cracked-helm"],
      [60, "Count Snackula", "velvet-cape"],
      [70, "Tara Rasque", "spiked-shell"],
      [80, "Lichard", "cursed-crown"],
    ]);
  });
  it("Marnie buys the items for 100 to 800", () => {
    expect(BOSSES.map((b) => balance.shops.buys.marnie[b.drop])).toEqual([100, 200, 300, 400, 500, 600, 700, 800]);
  });
});

describe("BOSS-2, STAGE-10: a boss's stage is only its fight", () => {
  it("the last find before it leads there, and the boss is already waiting", async () => {
    const p = await miner(mine(0), 89);
    expect((await p.swing()).stage).toEqual({ ...waiting(10), movedUp: true });
    expect(await p.stage()).toEqual(waiting(10));
  });

  it("can't be mined, waiting or beaten: nothing is spent; the stages before it can, and don't count", async () => {
    const p = await miner(mine(0), 90);
    const only = { error: { code: "stage_locked", message: "Only Hissy Fitz is here. Mine on another stage." } };
    expect(await p.swing()).toEqual(only); // a page that names no stage means the furthest
    expect(await p.swing(10)).toEqual(only);
    expect(await p.stats()).toEqual({ energy: 1000, health: 10 });
    const back = await p.swing(9);
    expect(back.finds).toEqual([{ itemId: "coal", quantity: 1 }]); // the die's highest side
    expect(back.stage).toBeUndefined();
    expect(await p.stage()).toEqual(waiting(10));
    expect(await p.swing(11)).toMatchObject({ error: { code: "stage_locked", message: "You haven't reached that stage yet." } });
    const beaten = await miner(mine(0), 130, { cleared: 10 });
    expect(await beaten.swing(10)).toEqual(only);
  });

  it("finds sent at the same moment can't slip past", async () => {
    const p = await miner(mine(0), 89);
    await Promise.all([p.swing(), p.swing(), p.swing()]);
    expect(await p.stage()).toEqual(waiting(10));
    expect(await env.DB.prepare("select catches from stages where farm_id = ?").bind(p.farmId).first()).toEqual({ catches: 90 });
  });

  it("whoever was partway through a boss's stage is at the boss", () => {
    for (const catches of [90, 94, 100]) expect(stageView("mining", catches)).toEqual(waiting(10));
  });

  it("the other stages, the other activities, and 90 and on have none", () => {
    expect(stageView("mining", 89)).toMatchObject({ world: 1, stage: 9, catches: 9 });
    expect(stageView("fishing", 90)).toEqual({ skill: "fishing", world: 1, stage: 10, catches: 0, needed: 10 });
    expect(stageGain("mining", 890, 80)).toMatchObject({ world: 9, stage: 10, catches: 0, movedUp: true });
    expect(stageView("mining", 1000, 80)).toMatchObject({ world: 11, stage: 1 });
  });
});

describe("BOSS-3, BOSS-6: beating one", () => {
  it("opens the next stage, gives the item, and says so again to a repeated request", async () => {
    const p = await miner(mine(5, 0, 0, 3), 90);
    const res = await p.fight("hissy-fitz");
    expect(res.status).toBe(201);
    const { battle, events } = (await res.json()) as BossFightResponse;
    expect(battle).toEqual({ id: expect.any(String), enemy: "hissy-fitz", placeId: "pebblepick-tunnel", enemyHp: 21, enemyHpMax: 21, turn: 0, status: "active" });
    expect(events[0]).toMatchObject({ type: "initiative", first: "you" });
    expect(await p.stats()).toEqual({ energy: 990, health: 10 });
    await p.weaken(battle);
    const id = crypto.randomUUID();
    const won = await p.attack(battle, id);
    expect(won).toMatchObject({ battle: { status: "won" }, opened: 11, stage: { skill: "mining", world: 2, stage: 1, catches: 0 } });
    expect(won.items).toContainEqual({ itemId: "shed-snakeskin", quantity: 1 });
    expect(await p.attack(battle, id)).toMatchObject({ opened: 11 });
    expect(await p.stage()).toEqual({ skill: "mining", world: 2, stage: 1, catches: 0, needed: 10 });
    expect((await p.swing()).stage).toMatchObject({ world: 2, stage: 1, catches: 1 });
    // Nothing to do with the dungeon.
    expect(await env.DB.prepare("select 1 from delves where farm_id = ?").bind(p.farmId).first()).toBeNull();
  });

  it("going back: it can be fought again and drops its item every time, and opens nothing", async () => {
    const p = await miner(mine(5, 0, 0, 3), 230, { cleared: 20 });
    for (const quantity of [1, 2]) {
      const b = await p.start("hissy-fitz");
      await p.weaken(b);
      const won = await p.attack(b);
      expect(won.opened).toBeUndefined();
      expect(won.items).toContainEqual({ itemId: "shed-snakeskin", quantity });
    }
    expect(await p.stage()).toMatchObject({ world: 3, stage: 4, catches: 0 });
    expect(await env.DB.prepare("select cleared from mine_bosses where farm_id = ?").bind(p.farmId).first()).toEqual({ cleared: 20 });
  });

  it("running or losing opens nothing; losing sends you home", async () => {
    const p = await miner(mine(5, 0, 99, 0, 0, 7), 100);
    const ran = await p.attack(await p.start("hissy-fitz"), undefined, "run");
    expect(ran.battle.status).toBe("fled");
    await env.DB.prepare("update characters set health = 1 where farm_id = ?").bind(p.farmId).run();
    const always = createApp(() => NOW, () => 0, undefined, () => 0);
    const b = ((await (await call(always, "POST", FIGHTS, p.cookie, { boss: "hissy-fitz" })).json()) as BossFightResponse).battle;
    expect(b.enemyHp).toBe(21);
    const lost = (await (await call(always, "POST", "/api/v1/me/battle/turns", p.cookie, { battleId: b.id, turn: b.turn, requestId: "lose", action: "attack" })).json()) as BattleTurnResponse;
    expect(lost.battle.status).toBe("lost");
    expect(await p.stats()).toEqual({ energy: 0, health: 1 });
    expect(await p.stage()).toEqual(waiting(10));
  });
});

describe("BOSS-3: players already past a boss", () => {
  it("the migration counts every boss they had passed as cleared", async () => {
    const at = async (catches: number) => {
      const p = await miner(mine(0), catches);
      return p.farmId;
    };
    const [early, edge, far, beyond] = [await at(99), await at(100), await at(457), await at(2000)];
    const insert = migration.split("--> statement-breakpoint")[1]!.replace(/^--.*$/gm, "").replace("insert into", "insert or ignore into");
    await env.DB.prepare(insert).run();
    const cleared = async (farmId: string) => (await env.DB.prepare("select cleared from mine_bosses where farm_id = ?").bind(farmId).first<{ cleared: number }>())?.cleared;
    expect([await cleared(early), await cleared(edge), await cleared(far), await cleared(beyond)]).toEqual([undefined, 10, 40, 80]);
  });

  it("nobody past a boss's stage is ever sent back to it", async () => {
    const p = await miner(mine(5, 0, 0, 3), 457);
    expect(await p.stage()).toMatchObject({ world: 5, stage: 6, catches: 7 });
    expect((await p.fight("seymour-lots")).status).toBe(201);
  });
});

describe("BOSS-4: starting a fight", () => {
  it("not before its stage, and only a real boss", async () => {
    const p = await miner(mine(0), 89);
    for (const boss of ["hissy-fitz", "rusty-hinges"]) expect(await (await p.fight(boss)).json()).toMatchObject({ error: { code: "stage_locked" } });
    for (const odd of ["rattlebones", "toString", 10, undefined]) expect((await p.fight(odd)).status).toBe(404);
    expect((await call(mine(0), "POST", FIGHTS, p.cookie, "{")).status).toBe(400);
  });

  it("needs a character, a Sword, and the energy to start and attack once", async () => {
    expect((await call(mine(0), "POST", FIGHTS, await signedInFarm(), { boss: "hissy-fitz" })).status).toBe(404);
    const none = await miner(mine(0), 100, { sword: null });
    expect(await (await none.fight("hissy-fitz")).json()).toMatchObject({ error: { code: "no_sword" } });
    const p = await miner(mine(0), 100);
    await env.DB.prepare("update characters set energy = 60 where farm_id = ?").bind(p.farmId).run();
    expect(await (await p.fight("hissy-fitz")).json()).toEqual({ error: { code: "too_tired", message: "Too tired to fight. You need 70 energy." } });
  });

  it("one battle at a time, and mining waits for it", async () => {
    const p = await miner(mine(5, 0), 100);
    const both = await Promise.all([p.fight("hissy-fitz"), p.fight("hissy-fitz")]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await p.swing()).toMatchObject({ error: { code: "in_battle" } });
  });
});

describe("BOSS-5: how strong they are", () => {
  it("the same whatever the level, with two moves each, the strong one on a recharge die", () => {
    for (const { id } of BOSSES) {
      const { stage: _stage, ...stats } = balance.bosses[id];
      expect(monsterStats(id, 1)).toEqual({ ...stats, strong: true });
      expect(monsterStats(id, 99)).toEqual(monsterStats(id, 1));
      const [strong, weak] = MONSTER_MOVES[id].map((m) => balance.combat.moves[m]);
      expect([strong!.damageDie, strong!.rechargeDie, weak!.damageDie, weak!.rechargeDie]).toEqual([8, 6, 4, 0]);
    }
    expect(BOSSES.map((b) => balance.bosses[b.id].health)).toEqual([21, 29, 40, 49, 68, 71, 82, 98]);
  });
});

describe("BOSS-5, LIB-13: about 6 wins in 10, for who each boss is made for", () => {
  const { bossReady, bossWins } = balance.workedOut;
  /** Out of 100 fights, attacking until it ends, with both levels this many higher. */
  const play = (enemy: keyof typeof bossReady, more = 0) => {
    const { tier } = bossReady[enemy];
    const [level, skill] = [bossReady[enemy].level + more, bossReady[enemy].combat + more];
    let seed = 20261223;
    const dice = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
    const { attackBonus, damageBonus, armor } = balance.combat;
    const attackEnergy = balance.skills.toolEnergy;
    const you = { skill, sword: { attackBonus: attackBonus[tier], damageBonus: damageBonus[tier] }, armor: armor[tier] };
    const full = { energy: balance.player.startEnergy + (level - 1) * balance.player.energyPerLevel, health: balance.player.startHealth + (level - 1) * balance.player.healthPerLevel };
    let wins = 0;
    let tired = 0;
    for (let i = 0; i < 4000; i++) {
      let energy = full.energy - 1;
      let s = openFight({ enemy, enemyHp: balance.bosses[enemy].health, health: full.health, level: 1 }, you, dice);
      while (s.status === "active" && energy >= attackEnergy[tier]) {
        energy -= attackEnergy[tier];
        s = resolveTurn({ enemy, enemyHp: s.enemyHp, health: s.health, level: 1 }, "attack", dice, you);
      }
      if (s.status === "won") wins++;
      if (s.status === "active") tired++;
    }
    return { wins: wins / 40, tired: tired / 40 };
  };
  const average = (more: number) => BOSSES.reduce((sum, b) => sum + play(b.id, more).wins, 0) / BOSSES.length;

  it.each(BOSSES.map((b) => b.id))("%s", (enemy) => {
    const { wins, tired } = play(enemy);
    expect(wins).toBeGreaterThan(bossWins.ready - 4);
    expect(wins).toBeLessThan(bossWins.ready + 5);
    expect(tired).toBeLessThan(3); // hardly anyone runs out of energy
  });

  it("a level behind, and a level ahead", () => {
    expect(Math.abs(average(-1) - bossWins.behind)).toBeLessThan(2);
    expect(Math.abs(average(1) - bossWins.ahead)).toBeLessThan(2);
  });
});

describe("ACCOUNT-13: deleting the farmer", () => {
  it("forgets the bosses", async () => {
    const p = await miner(mine(0), 100, { cleared: 10 });
    expect((await call(mine(0), "DELETE", "/api/v1/me", p.cookie)).status).toBe(204);
    expect(await env.DB.prepare("select 1 from mine_bosses where farm_id = ?").bind(p.farmId).first()).toBeNull();
  });
});
