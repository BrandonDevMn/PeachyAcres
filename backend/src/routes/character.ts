import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { type AuthEnv, requireSession } from "../auth/session";
import { getDb } from "../db/client";
import { characters, inventory } from "../db/schema";
import { type RandomInt, isIconId, isValidName, makeName, nameKey } from "../game/character";
import { STARTING_ITEMS } from "../game/inventory";
import type { CharacterResponse, NameSuggestionResponse, NameTakenResponse } from "../shared/types";

// Character creation, docs/specs/003-character-creation.md. Every route needs a session.

/** How many random names to try before giving up (1.6 million names, so this never runs out). */
export const NAME_TRIES = 20;

/** A random whole number below max, from the Workers crypto source. */
export function cryptoRandomInt(max: number): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % max;
}

export function characterRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();
  routes.use("*", requireSession(now));

  async function unusedName(db: ReturnType<typeof getDb>): Promise<string | null> {
    for (let i = 0; i < NAME_TRIES; i++) {
      const name = makeName(randomInt);
      const taken = await db.query.characters.findFirst({ where: eq(characters.userNameKey, nameKey(name)) });
      if (!taken) return name;
    }
    return null;
  }

  async function characterOf(db: ReturnType<typeof getDb>, farmId: string) {
    return db.query.characters.findFirst({ where: eq(characters.farmId, farmId) });
  }

  routes.get("/", async (c) => {
    const row = await characterOf(getDb(c.env.DB), c.get("farmId"));
    const body: CharacterResponse = { character: row ? { userName: row.userName, iconId: row.iconId } : null };
    return c.json(body);
  });

  routes.post("/name", async (c) => {
    const name = await unusedName(getDb(c.env.DB));
    if (!name) return c.json({ error: "No free name right now. Try again." }, 503);
    const body: NameSuggestionResponse = { userName: name };
    return c.json(body);
  });

  routes.post("/", async (c) => {
    const db = getDb(c.env.DB);
    const farmId = c.get("farmId");
    let input: { userName?: unknown; iconId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return c.json({ error: "Bad request" }, 400);
    }
    const { userName, iconId } = input;
    if (typeof userName !== "string" || !isValidName(userName)) return c.json({ error: "Bad name" }, 400);
    if (!isIconId(iconId)) return c.json({ error: "Bad icon" }, 400);
    if (await characterOf(db, farmId)) return c.json({ error: "Character already exists" }, 409);

    try {
      // The character and its starting items are saved together, or not at all (spec 008).
      await db.batch([
        db.insert(characters).values({ farmId, userName, userNameKey: nameKey(userName), iconId, createdAt: now() }),
        db.insert(inventory).values(STARTING_ITEMS.map((item) => ({ farmId, ...item }))),
      ]);
    } catch {
      // The unique name index (or a second save racing this one) said no.
      if (await characterOf(db, farmId)) return c.json({ error: "Character already exists" }, 409);
      const body: NameTakenResponse = { error: "Name taken", suggestion: await unusedName(db) };
      return c.json(body, 409);
    }
    const body: CharacterResponse = { character: { userName, iconId } };
    return c.json(body);
  });

  return routes;
}
