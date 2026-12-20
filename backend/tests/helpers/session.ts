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
