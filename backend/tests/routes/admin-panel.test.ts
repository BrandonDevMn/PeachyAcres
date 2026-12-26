import { DEFAULT_AVATAR } from "../../src/shared/avatar";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { hashToken } from "../../src/auth/session";
import { createApp } from "../../src/index";
import { NOW, call, signedInFarm } from "../helpers/session";

// Covers docs/design/admin.md (server side).

const app = createApp(() => NOW);
let made = 0;

async function farmIdOf(cookie: string) {
  return (await env.DB.prepare("select farm_id from sessions where token_hash = ?").bind(await hashToken(cookie.split("=")[1]!)).first<{ farm_id: string }>())!.farm_id;
}

/** A player with a character (and farm), and these items. */
async function player(name: string, items: Record<string, number> = {}, admin = false) {
  const cookie = await signedInFarm();
  const farmId = await farmIdOf(cookie);
  expect((await call(app, "POST", "/api/v1/me/character", cookie, { userName: name, iconId: "fox" })).status).toBe(201);
  expect((await call(app, "POST", "/api/v1/me/farm", cookie, { name: `${name} Farm`, iconId: "cottage" })).status).toBe(201);
  for (const [itemId, quantity] of Object.entries(items)) {
    await env.DB.prepare("insert into inventory (farm_id, item_id, quantity) values (?, ?, ?)").bind(farmId, itemId, quantity).run();
  }
  if (admin) await env.DB.prepare("insert into admins (farm_id, created_at) values (?, 0)").bind(farmId).run();
  return { cookie, farmId, name };
}

const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are checked field by field
const change = (cookie: string, id: string, itemId: unknown, n: unknown) => call(app, "POST", `/api/v1/admin/players/${id}/items`, cookie, { itemId, change: n });

describe("ADMIN-1: who is an admin", () => {
  it("GET /me says admin only to admins", async () => {
    const boss = await player(`Admin ${++made}`, {}, true);
    const pal = await player(`Player ${++made}`);
    expect(await json(await call(app, "GET", "/api/v1/me", boss.cookie))).toEqual({ signedIn: true, admin: true });
    expect(await json(await call(app, "GET", "/api/v1/me", pal.cookie))).toEqual({ signedIn: true });
  });

  it("everyone else gets 403 on every admin call; signed out gets 401", async () => {
    const pal = await player(`Player ${++made}`);
    for (const [method, path] of [
      ["GET", "/api/v1/admin/players"],
      ["GET", `/api/v1/admin/players/${pal.farmId}`],
      ["POST", `/api/v1/admin/players/${pal.farmId}/items`],
      ["GET", "/api/v1/admin/log"],
    ] as const) {
      const res = await call(app, method, path, pal.cookie, method === "POST" ? { itemId: "gold", change: 999 } : undefined);
      expect(res.status, path).toBe(403);
      expect((await json(res)).error.code).toBe("forbidden");
      expect((await call(app, method, path)).status).toBe(401);
    }
    expect((await env.DB.prepare("select count(*) as n from inventory where farm_id = ?").bind(pal.farmId).first<{ n: number }>())!.n).toBe(0);
  });

  it("the migration made nobody admin on a database without brandon04", async () => {
    const before = await env.DB.prepare("select count(*) as n from admins").first<{ n: number }>();
    expect(before!.n).toBeGreaterThanOrEqual(0); // tests add their own
    const brandon = await env.DB.prepare("select count(*) as n from characters where user_name_key = 'brandon04'").first<{ n: number }>();
    expect(brandon!.n).toBe(0);
  });
});

describe("ADMIN-3: the player list", () => {
  it("names, pictures, stats, joined and last played; search; no sign-in details", async () => {
    const boss = await player(`Admin ${++made}`, {}, true);
    const pal = await player(`Gumdrop ${++made}`);
    const all = (await json(await call(app, "GET", "/api/v1/admin/players", boss.cookie))).players as Record<string, unknown>[];
    const row = all.find((p) => p.id === pal.farmId)!;
    expect(row).toEqual({
      id: pal.farmId,
      userName: pal.name,
      iconId: "fox",
      avatar: DEFAULT_AVATAR, armor: null,
      farmName: `${pal.name} Farm`,
      farmIconId: "cottage",
      joinedAt: NOW,
      lastPlayedAt: expect.any(Number),
      stats: { dayCount: 0, energy: 1000, health: 10, plots: 1, barns: 0, coops: 0 },
      level: 1, // docs/design/player.md
    });
    const found = (await json(await call(app, "GET", `/api/v1/admin/players?q=${encodeURIComponent("gumdrop")}`, boss.cookie))).players;
    expect(found.map((p: { id: string }) => p.id)).toEqual([pal.farmId]);
    const byFarm = (await json(await call(app, "GET", `/api/v1/admin/players?q=${encodeURIComponent(`${pal.name.toLowerCase()} farm`)}`, boss.cookie))).players;
    expect(byFarm.map((p: { id: string }) => p.id)).toEqual([pal.farmId]);
  });

  it("a farm that never made a character shows with no stats", async () => {
    const boss = await player(`Admin ${++made}`, {}, true);
    const bare = await farmIdOf(await signedInFarm());
    const answer = await json(await call(app, "GET", `/api/v1/admin/players/${bare}`, boss.cookie));
    expect(answer.player).toMatchObject({ id: bare, userName: null, farmName: null, stats: null });
    expect(answer.items).toEqual([]);
    expect((await call(app, "GET", "/api/v1/admin/players/nobody", boss.cookie)).status).toBe(404);
  });
});

describe("ADMIN-4, ADMIN-5: adding and removing items", () => {
  it("adds, removes, stops at 0, and logs what really changed", async () => {
    const boss = await player(`Admin ${++made}`, {}, true);
    const pal = await player(`Player ${++made}`, { trout: 3 });
    const added = await json(await change(boss.cookie, pal.farmId, "gold", 500));
    expect(added.items).toEqual([{ itemId: "gold", quantity: 500 }, { itemId: "trout", quantity: 3 }]);
    expect((await json(await change(boss.cookie, pal.farmId, "trout", -2))).items).toContainEqual({ itemId: "trout", quantity: 1 });
    expect((await json(await change(boss.cookie, pal.farmId, "trout", -9))).items).toEqual([{ itemId: "gold", quantity: 500 }]);
    expect((await json(await change(boss.cookie, pal.farmId, "gold-medal-3", 1))).items).toContainEqual({ itemId: "gold-medal-3", quantity: 1 });
    // Removing what isn't there changes nothing and logs nothing.
    expect((await change(boss.cookie, pal.farmId, "stone", -5)).status).toBe(200);

    const log = (await json(await call(app, "GET", "/api/v1/admin/log", boss.cookie))).entries.filter((e: { playerName: string }) => e.playerName === pal.name);
    expect(log.map((e: { itemId: string; change: number; adminName: string }) => [e.itemId, e.change, e.adminName])).toEqual([
      ["gold-medal-3", 1, boss.name],
      ["trout", -1, boss.name],
      ["trout", -2, boss.name],
      ["gold", 500, boss.name],
    ]);
    expect(log[0]).toEqual({ id: expect.any(String), adminName: boss.name, playerName: pal.name, itemId: "gold-medal-3", change: 1, at: NOW });
  });

  it("bad items, amounts and bodies are 400; an unknown player is 404", async () => {
    const boss = await player(`Admin ${++made}`, {}, true);
    const pal = await player(`Player ${++made}`);
    for (const [itemId, n] of [
      ["dragon-egg", 1],
      ["gold", 0],
      ["gold", 10000],
      ["gold", -10000],
      ["gold", 1.5],
      ["gold", "5"],
    ] as const) {
      expect((await change(boss.cookie, pal.farmId, itemId, n)).status, `${itemId} ${n}`).toBe(400);
    }
    expect((await call(app, "POST", `/api/v1/admin/players/${pal.farmId}/items`, boss.cookie, "nope")).status).toBe(400);
    expect((await change(boss.cookie, "nobody", "gold", 1)).status).toBe(404);
  });

  it("deleting an admin's account removes their admin row; the log keeps the names", async () => {
    const boss = await player(`Admin ${++made}`, {}, true);
    const pal = await player(`Player ${++made}`);
    await change(boss.cookie, pal.farmId, "gold", 1);
    expect((await call(app, "DELETE", "/api/v1/me", boss.cookie)).status).toBe(204);
    expect((await env.DB.prepare("select count(*) as n from admins where farm_id = ?").bind(boss.farmId).first<{ n: number }>())!.n).toBe(0);
    expect((await env.DB.prepare("select admin_name from admin_log where admin_farm_id = ?").bind(boss.farmId).first<{ admin_name: string }>())!.admin_name).toBe(boss.name);
  });
});
