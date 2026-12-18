import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { authRoutes } from "./auth/routes";
import { type AuthEnv, requireSession } from "./auth/session";
import { getDb } from "./db/client";
import type { RandomInt } from "./game/character";
import { apiError } from "./http/errors";
import { accountRoutes } from "./routes/account";
import { characterRoutes, cryptoRandomInt } from "./routes/character";
import { farmRoutes } from "./routes/farm";
import { inventoryRoutes } from "./routes/inventory";
import { BUILD_INFO } from "./shared/build-info";
import type { HealthResponse, SignedInResponse } from "./shared/types";

// The API, docs/specs/011-api-rules.md: everything under /api/v1, the signed-in player's things
// under /api/v1/me, one error shape, and nothing cached.

/** Builds the API. "now" and the random source are passed in so tests control them. */
export function createApp(now: () => number = Date.now, randomInt: RandomInt = cryptoRandomInt) {
  const app = new Hono<{ Bindings: Cloudflare.Env }>();
  const v1 = new Hono<{ Bindings: Cloudflare.Env }>();

  // Rule 5: no API answer is ever cached, "not found" included.
  app.use("/api/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  v1.get("/health", async (c) => {
    const db = getDb(c.env.DB);
    const row = await db.get<{ ok: number }>(sql`select 1 as ok`);
    const body: HealthResponse = { ok: true, db: row?.ok === 1 };
    return c.json(body);
  });

  // Build stamp for the Info page (spec 009). No session needed.
  v1.get("/version", (c) => c.json(BUILD_INFO));

  // Passkey sign-in (spec 002). These keep the usual passkey action names.
  v1.route("/auth", authRoutes(now));

  // Everything about the signed-in player needs a session.
  const me = new Hono<AuthEnv>();
  me.use("*", requireSession(now));
  me.get("/", (c) => {
    const body: SignedInResponse = { signedIn: true };
    return c.json(body);
  });
  me.route("/", accountRoutes());
  me.route("/character", characterRoutes(now, randomInt));
  me.route("/farm", farmRoutes(now, randomInt));
  me.route("/inventory", inventoryRoutes());
  v1.route("/me", me);

  app.route("/api/v1", v1);
  // Rule 1: anything else under /api (including the old addresses) is not found.
  app.notFound((c) => apiError(c, 404, "not_found", "Not found"));
  return app;
}

export default createApp();
