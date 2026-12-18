import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { authRoutes } from "./auth/routes";
import { getDb } from "./db/client";
import type { RandomInt } from "./game/character";
import { characterRoutes, cryptoRandomInt } from "./routes/character";
import { farmRoutes } from "./routes/farm";
import { inventoryRoutes } from "./routes/inventory";
import { accountRoutes } from "./routes/account";
import { BUILD_INFO } from "./shared/build-info";
import type { HealthResponse } from "./shared/types";

/** Builds the API. "now" and the random source are passed in so tests control them. */
export function createApp(now: () => number = Date.now, randomInt: RandomInt = cryptoRandomInt) {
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
  app.route("/api/character", characterRoutes(now, randomInt));
  app.route("/api/farm", farmRoutes(now, randomInt));
  app.route("/api/inventory", inventoryRoutes(now));
  app.route("/api/account", accountRoutes(now));

  // Build stamp for the Info page (spec 009). No session needed.
  app.get("/api/version", (c) => c.json(BUILD_INFO));

  app.notFound((c) => c.json({ error: "Not found" }, 404));
  return app;
}

export default createApp();
