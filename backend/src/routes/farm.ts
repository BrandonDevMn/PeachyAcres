import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { apiError } from "../http/errors";
import { getDb } from "../db/client";
import { farmProfiles } from "../db/schema";
import type { RandomInt } from "../game/character";
import { isFarmIconId, makeFarmName } from "../game/farm";
import { NAME_PROBLEM_TEXT, TAKEN_TEXT, cleanName, nameKey, nameProblem } from "../shared/names";
import type { FarmNameResponse, FarmResponse } from "../shared/types";

// Farm setup, docs/design/player.md. Mounted under /api/v1/me/farm, behind the session
// check (docs/tech/backend.md).

export function farmRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  const profileOf = (db: ReturnType<typeof getDb>, farmId: string) =>
    db.query.farmProfiles.findFirst({ where: eq(farmProfiles.farmId, farmId) });

  routes.get("/", async (c) => {
    const row = await profileOf(getDb(c.env.DB), c.get("farmId"));
    const body: FarmResponse = { farm: row ? { name: row.name, iconId: row.iconId } : null };
    return c.json(body);
  });

  /** docs/design/player.md: a suggestion nobody has yet (a few tries), else the last one tried. */
  async function unusedFarmName(db: ReturnType<typeof getDb>): Promise<string> {
    let name = makeFarmName(randomInt);
    for (let i = 0; i < 10; i++) {
      if (!(await db.query.farmProfiles.findFirst({ where: eq(farmProfiles.nameKey, nameKey(name)) }))) return name;
      name = makeFarmName(randomInt);
    }
    return name;
  }

  /** docs/design/player.md: the cleaned name, or the 400 that says what's wrong with it. */
  function checkedName(c: Context<AuthEnv>, raw: unknown): string | Response {
    if (typeof raw !== "string") return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT.length);
    const name = cleanName(raw);
    const problem = nameProblem(name);
    return problem ? apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT[problem]) : name;
  }

  routes.get("/name-suggestion", async (c) => {
    const body: FarmNameResponse = { name: await unusedFarmName(getDb(c.env.DB)) };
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
    const name = checkedName(c, input.name);
    if (name instanceof Response) return name;
    const { iconId } = input;
    if (!isFarmIconId(iconId)) return apiError(c, 400, "invalid_icon", "Bad icon");
    if (await profileOf(db, farmId)) return apiError(c, 409, "already_exists", "Farm already set up");
    try {
      await db.insert(farmProfiles).values({ farmId, name, nameKey: nameKey(name), iconId, createdAt: now() });
    } catch {
      // A second save racing this one won, or the unique name index said no.
      if (await profileOf(db, farmId)) return apiError(c, 409, "already_exists", "Farm already set up");
      return apiError(c, 409, "name_taken", TAKEN_TEXT, { suggestion: await unusedFarmName(db) });
    }
    const body: FarmResponse = { farm: { name, iconId } };
    return c.json(body, 201);
  });

  // docs/design/player.md: rename the farm; docs/design/player.md: from the Farm page, and the picture too (optional).
  // Your own current name counts as free.
  routes.patch("/", async (c) => {
    const db = getDb(c.env.DB);
    const farmId = c.get("farmId");
    let input: { name?: unknown; iconId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const name = checkedName(c, input.name);
    if (name instanceof Response) return name;
    if (input.iconId !== undefined && !isFarmIconId(input.iconId)) return apiError(c, 400, "invalid_icon", "Bad icon");
    const current = await profileOf(db, farmId);
    if (!current) return apiError(c, 404, "not_found", "No farm yet");
    const iconId = (input.iconId as string | undefined) ?? current.iconId;
    try {
      await db.update(farmProfiles).set({ name, nameKey: nameKey(name), iconId }).where(eq(farmProfiles.farmId, farmId));
    } catch {
      return apiError(c, 409, "name_taken", TAKEN_TEXT, { suggestion: await unusedFarmName(db) });
    }
    const body: FarmResponse = { farm: { name, iconId } };
    return c.json(body);
  });

  return routes;
}
