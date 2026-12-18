import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { type AuthEnv, requireSession } from "../auth/session";
import { getDb } from "../db/client";
import { farmProfiles } from "../db/schema";
import type { RandomInt } from "../game/character";
import { isFarmIconId, isValidFarmName, makeFarmName } from "../game/farm";
import type { FarmNameResponse, FarmResponse } from "../shared/types";

// Farm setup, docs/specs/004-farm-setup.md. Every route needs a session.

export function farmRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();
  routes.use("*", requireSession(now));

  const profileOf = (db: ReturnType<typeof getDb>, farmId: string) =>
    db.query.farmProfiles.findFirst({ where: eq(farmProfiles.farmId, farmId) });

  routes.get("/", async (c) => {
    const row = await profileOf(getDb(c.env.DB), c.get("farmId"));
    const body: FarmResponse = { farm: row ? { name: row.name, iconId: row.iconId } : null };
    return c.json(body);
  });

  routes.post("/name", (c) => {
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
      return c.json({ error: "Bad request" }, 400);
    }
    const { name, iconId } = input;
    if (typeof name !== "string" || !isValidFarmName(name)) return c.json({ error: "Bad name" }, 400);
    if (!isFarmIconId(iconId)) return c.json({ error: "Bad icon" }, 400);
    if (await profileOf(db, farmId)) return c.json({ error: "Farm already set up" }, 409);
    try {
      await db.insert(farmProfiles).values({ farmId, name, iconId, createdAt: now() });
    } catch {
      // A second save racing this one won.
      return c.json({ error: "Farm already set up" }, 409);
    }
    const body: FarmResponse = { farm: { name, iconId } };
    return c.json(body);
  });

  return routes;
}
