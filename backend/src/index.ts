import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { authRoutes } from "./auth/routes";
import { getDb } from "./db/client";
import type { HealthResponse } from "./shared/types";

/** Builds the API. "now" is passed in so tests control time. */
export function createApp(now: () => number = Date.now) {
  const app = new Hono<{ Bindings: Cloudflare.Env }>();

  app.get("/api/health", async (c) => {
    const db = getDb(c.env.DB);
    const row = await db.get<{ ok: number }>(sql`select 1 as ok`);
    const body: HealthResponse = { ok: true, db: row?.ok === 1 };
    return c.json(body);
  });

  // Passkey sign-in, docs/specs/002-passkey-sign-in.md. Game routes added later use
  // requireSession from ./auth/session so they answer 401 without a valid session.
  app.route("/api/auth", authRoutes(now));

  app.notFound((c) => c.json({ error: "Not found" }, 404));
  return app;
}

export default createApp();
