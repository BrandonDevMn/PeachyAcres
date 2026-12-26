import { env } from "cloudflare:workers";
import { hashToken } from "../../src/auth/session";
import type { createApp } from "../../src/index";

/** 2026-12-11 UTC: December has no blessing (docs/design/time.md), so tests see the usual rules. */
export const NOW = 1_797_000_000_000;

/** A signed-in farm: a farm row and a session, without going through a passkey. Returns the cookie. */
export async function signedInFarm(): Promise<string> {
  const farmId = crypto.randomUUID();
  const token = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("insert into farms (id, created_at) values (?, ?)").bind(farmId, NOW),
    env.DB.prepare("insert into sessions (token_hash, farm_id, created_at, expires_at) values (?, ?, ?, ?)").bind(
      await hashToken(token),
      farmId,
      NOW,
      NOW + 1_000_000,
    ),
  ]);
  return `pa_session=${token}`;
}

/** Calls the app with JSON and an optional session cookie. */
export function call(app: ReturnType<typeof createApp>, method: string, path: string, cookie?: string, body?: unknown) {
  return app.request(
    path,
    {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    },
    env,
  );
}

/** Picks from a fixed list of numbers, over and over. */
export function picks(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length]!;
}

/** COMBAT-1: nothing in the game starts a battle until there are bosses, so tests put one in themselves. */
export async function putInBattle(farmId: string, enemy: "rattlebones" | "pond-serpent" | "sasquatch" = "sasquatch", enemyHp = 6) {
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "insert into battles (id, farm_id, enemy, place_id, enemy_hp, enemy_hp_max, turn, status, created_at, updated_at) values (?, ?, ?, 'blossomwood-grove', ?, ?, 0, 'active', ?, ?)",
  ).bind(id, farmId, enemy, enemyHp, enemyHp, NOW, NOW).run();
  return { id, enemy, placeId: "blossomwood-grove", enemyHp, enemyHpMax: enemyHp, turn: 0, status: "active" };
}

/** The game as it is, with the starter clothes in every Bag (tests/apply-migrations.ts takes them out). */
export const wearClothes = () => env.DB.exec("drop trigger if exists no_starter_clothes");
