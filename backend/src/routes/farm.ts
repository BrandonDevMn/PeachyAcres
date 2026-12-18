import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { apiError } from "../http/errors";
import { getDb } from "../db/client";
import { farmProfiles } from "../db/schema";
import type { RandomInt } from "../game/character";
import { isFarmIconId, isValidFarmName, makeFarmName } from "../game/farm";
import type { FarmNameResponse, FarmResponse } from "../shared/types";

// Farm setup, docs/specs/004-farm-setup.md. Mounted under /api/v1/me/farm, behind the session
// check (docs/specs/011-api-rules.md).

export function farmRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  const profileOf = (db: ReturnType<typeof getDb>, farmId: string) =>
    db.query.farmProfiles.findFirst({ where: eq(farmProfiles.farmId, farmId) });

  routes.get("/", async (c) => {
    const row = await profileOf(getDb(c.env.DB), c.get("farmId"));
    const body: FarmResponse = { farm: row ? { name: row.name, iconId: row.iconId } : null };
    return c.json(body);
  });

  routes.get("/name-suggestion", (c) => {
    const body: FarmNameResponse = { name: makeFarmName(randomInt) };
    return c.json(body);
  });

  routes.post("/", async (c) => {
    const db = getDb(c.env.DB);
    const farmId = c.get("farmId");
    let input: { name?: unknown; iconId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const { name, iconId } = input;
    if (typeof name !== "string" || !isValidFarmName(name)) return apiError(c, 400, "invalid_name", "Bad name");
    if (!isFarmIconId(iconId)) return apiError(c, 400, "invalid_icon", "Bad icon");
    if (await profileOf(db, farmId)) return apiError(c, 409, "already_exists", "Farm already set up");
    try {
      await db.insert(farmProfiles).values({ farmId, name, iconId, createdAt: now() });
    } catch {
      // A second save racing this one won.
      return apiError(c, 409, "already_exists", "Farm already set up");
    }
    const body: FarmResponse = { farm: { name, iconId } };
    return c.json(body, 201);
  });

  return routes;
}
