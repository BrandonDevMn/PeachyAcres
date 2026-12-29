import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import type { Battle, BattleTurnResponse, DelveFightResponse } from "../../src/shared/types";
import { NOW, call, picks, signedInFarm } from "../helpers/session";

// Covers docs/design/delving.md (server side): levels, starting a fight, and what a win opens.

let made = 0;
/** The first battle die picks the monster (0 Rattlebones, 1 Pond Serpent, 2 Sasquatch), then a d20 each for who goes first. */
const cave = (...dice: number[]) => createApp(() => NOW, picks(0), undefined, picks(...dice));

async function delver(app: ReturnType<typeof createApp>, { sword = "sword" as string | null, cleared = 0 } = {}) {
  const cookie = await signedInFarm();
  const { farm_id: farmId } = (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!;
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: `CaveFox${800 + ++made}`, iconId: "fox" })).status).toBe(201);
  if (sword) await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, 1)").bind(farmId, sword).run();
  if (cleared) await env.DB.prepare("insert into delves (farm_id, cleared) values (?, ?)").bind(farmId, cleared).run();
  const delve = (level?: unknown) => call(app, "POST", "/api/v1/me/delving/fights", cookie, { level });
  const start = async (level?: number) => ((await (await delve(level)).json()) as { battle: Battle }).battle;
  const turn = async (b: Battle, action: string, requestId = crypto.randomUUID()) =>
    (await (await call(app, "POST", "/api/v1/me/battle/turns", cookie, { battleId: b.id, turn: b.turn, requestId, action })).json()) as BattleTurnResponse;
  const deepest = async () => ((await (await call(app, "GET", "/api/v1/me/delving", cookie)).json()) as { deepest: number }).deepest;
  const stats = () => env.DB.prepare("select energy, health from characters where farm_id = ?").bind(farmId).first();
  return { cookie, farmId, delve, start, turn, deepest, stats };
}

describe("DELVE-2 to DELVE-4: down the dungeon", () => {
  it("starts at 01; a fight there takes 1 energy, with a level 1 monster; a win opens 02", async () => {
    const p = await delver(cave(1, 5, 0, 0, 3));
    expect(await p.deepest()).toBe(1);
    const res = await p.delve();
    expect(res.status).toBe(201);
    const { battle } = (await res.json()) as { battle: Battle };
    expect(battle).toEqual({ id: expect.any(String), enemy: "pond-serpent", placeId: "mosslantern-depths", level: 1, enemyHp: 6, enemyHpMax: 6, turn: 0, status: "active" });
    expect(await p.stats()).toEqual({ energy: 990, health: 10 });
    expect(await (await call(cave(0), "GET", "/api/v1/me/battle", p.cookie)).json()).toEqual({ battle });
    await env.DB.prepare("update battles set enemy_hp = 1 where id = ?").bind(battle.id).run();
    const id = crypto.randomUUID();
    const won = await p.turn(battle, "attack", id);
    expect(won).toMatchObject({ battle: { status: "won", level: 1 }, opened: 2 });
    expect(await p.turn(battle, "attack", id)).toMatchObject({ opened: 2 }); // the same request again
    expect(await p.deepest()).toBe(2);
  });

  it("a fifth level's monster is stronger; running or losing opens nothing and takes nothing back", async () => {
    const p = await delver(cave(0, 0, 1), { cleared: 4 });
    const b = await p.start();
    expect(b).toMatchObject({ level: 5, enemyHpMax: 20 });
    expect(await p.turn(b, "run")).toMatchObject({ battle: { status: "fled" } });
    expect(await p.deepest()).toBe(5);
    const again = await p.start();
    expect(again.enemyHp).toBe(20); // COMBAT-6: a new one
    await env.DB.prepare("update characters set health = 1 where farm_id = ?").bind(p.farmId).run();
    const lost = await p.turn(again, "attack");
    expect(lost.battle.status).toBe("lost");
    expect(lost.opened).toBeUndefined();
    expect(await p.deepest()).toBe(5);
  });
});

describe("COMBAT-15: who goes first", () => {
  it("the monster attacks at once when it wins the roll: health, armor and the answer say so", async () => {
    const p = await delver(cave(2, 0, 19, 1, 0, 3)); // a weak hit for 4
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, 'stone-armor', 1)").bind(p.farmId).run();
    const body = (await (await p.delve()).json()) as DelveFightResponse;
    expect(body.events).toEqual([{ type: "initiative", you: 2, enemy: 20, first: "enemy" }, { type: "enemy_hit", amount: 2, move: "big-swat" }]);
    expect(body.battle).toMatchObject({ turn: 0, status: "active" });
    expect(body.stats).toMatchObject({ energy: { current: 990 }, health: { current: 8 } });
    expect(body.tools!.find((t) => t.itemId === "stone-armor")).toMatchObject({ usesLeft: 149 });
    expect(await p.stats()).toEqual({ energy: 990, health: 8 });
  });

  it("COMBAT-10: it can be over at once", async () => {
    const p = await delver(cave(2, 0, 19, 1, 0, 3));
    await env.DB.prepare("update characters set health = 2 where farm_id = ?").bind(p.farmId).run();
    const body = (await (await p.delve()).json()) as DelveFightResponse;
    expect(body.battle.status).toBe("lost");
    expect(await p.stats()).toEqual({ energy: 0, health: 1 });
    expect(await (await call(cave(0), "GET", "/api/v1/me/battle", p.cookie)).json()).toEqual({ battle: null });
  });
});

describe("DELVE-5: going back", () => {
  it("a cleared level can be fought again for its drop, and opens nothing", async () => {
    const p = await delver(cave(2, 3), { cleared: 6 });
    const b = await p.start(2);
    expect(b).toMatchObject({ level: 2, enemyHpMax: 7 });
    await env.DB.prepare("update battles set enemy_hp = 1 where id = ?").bind(b.id).run();
    const won = await p.turn(b, "attack");
    expect(won.opened).toBeUndefined();
    expect(won.items).toContainEqual({ itemId: "tuft-of-fur", quantity: 1 });
    expect(await p.deepest()).toBe(7);
  });

  it("not past the deepest, and only real levels", async () => {
    const p = await delver(cave(0), { cleared: 2 });
    const locked = await p.delve(4);
    expect(locked.status).toBe(409);
    expect(await locked.json()).toEqual({ error: { code: "stage_locked", message: "You haven't reached that stage yet." } });
    for (const odd of [0, -2, 1.5, "2"]) expect((await p.delve(odd)).status).toBe(400);
    expect((await call(cave(0), "POST", "/api/v1/me/delving/fights", p.cookie, "{")).status).toBe(400);
    expect((await p.delve(3)).status).toBe(201);
  });
});

describe("DELVE-6, COMBAT-3: starting", () => {
  it("needs the energy to start and for one Attack", async () => {
    const p = await delver(cave(0));
    await env.DB.prepare("update characters set energy = 60 where farm_id = ?").bind(p.farmId).run();
    const res = await p.delve();
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "too_tired", message: "Too tired to delve. You need 70 energy." } });
    expect(await p.stats()).toEqual({ energy: 60, health: 10 });
  });

  it("needs a Sword in use and a character", async () => {
    const none = await delver(cave(0), { sword: null });
    expect(await (await none.delve()).json()).toMatchObject({ error: { code: "no_sword" } });
    const two = await delver(cave(0));
    await env.DB.prepare("insert into tool_picks (farm_id, kind, item_id, tool_id) values (?, 'sword', null, null)").bind(two.farmId).run();
    expect(await (await two.delve()).json()).toMatchObject({ error: { code: "no_tool_picked" } });
    expect((await call(cave(0), "POST", "/api/v1/me/delving/fights", await signedInFarm(), {})).status).toBe(404);
  });

  it("one at a time, two taps at once included; gathering waits", async () => {
    const p = await delver(cave(0));
    const both = await Promise.all([p.delve(), p.delve(), p.delve()]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await (await p.delve()).json()).toMatchObject({ error: { code: "in_battle" } });
    const n = await env.DB.prepare("select count(*) as n from battles where farm_id = ?").bind(p.farmId).first<{ n: number }>();
    expect(n!.n).toBe(1);
  });

  it("deleting the farmer forgets the levels", async () => {
    const p = await delver(cave(0), { cleared: 3 });
    expect((await call(cave(0), "DELETE", "/api/v1/me", p.cookie)).status).toBe(204);
    expect(await env.DB.prepare("select 1 from delves where farm_id = ?").bind(p.farmId).first()).toBeNull();
  });
});
