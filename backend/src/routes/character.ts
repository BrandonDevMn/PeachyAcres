import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters, inventory } from "../db/schema";
import { type RandomInt, isIconId, makeName } from "../game/character";
import { NAME_PROBLEM_TEXT, TAKEN_TEXT, cleanName, nameKey, nameProblem } from "../shared/names";
import { STARTING_ITEMS } from "../game/inventory";
import { dateOf } from "../game/calendar";
import { STARTING_STATS, toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { type Avatar, isAvatar, wholeAvatar } from "../shared/avatar";
import type { AvatarResponse, CharacterResponse, NameSuggestionResponse } from "../shared/types";
import { levelProgress, levelSum } from "../game/skills";
import { skillXps } from "./skills";

// Character creation, docs/design/player.md. Mounted under /api/v1/me/character,
// behind the session check (docs/tech/backend.md).

/** How many random names to try before giving up (1.6 million names, so this never runs out). */
export const NAME_TRIES = 20;

/** A random whole number below max, from the Workers crypto source. */
export function cryptoRandomInt(max: number): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % max;
}

/** AVATAR-6: nothing until the player has saved one; the page then shows the default. */
function avatarOf(row: typeof characters.$inferSelect): { avatar?: Avatar } {
  if (row.avatarLook) return { avatar: wholeAvatar(JSON.parse(row.avatarLook)) };
  return row.avatarSkin ? { avatar: wholeAvatar({ skin: row.avatarSkin, hair: row.avatarHair, eyes: row.avatarEyes }) } : {};
}

export function characterRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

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
    // docs/design/player.md: the level, and how far the skills are towards the next one.
    const progress = row ? levelProgress(levelSum(await skillXps(c, c.get("farmId")))) : null;
    const body: CharacterResponse = {
      character: row
        ? { userName: row.userName, iconId: row.iconId, stats: toStats(row, c.get("realMonth")), date: dateOf(row.dayCount), level: row.level, levelProgress: progress!, ...avatarOf(row) }
        : null,
    };
    return c.json(body);
  });

  routes.get("/name-suggestion", async (c) => {
    const name = await unusedName(getDb(c.env.DB));
    if (!name) return apiError(c, 503, "no_free_name", "No free name right now. Try again.");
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
      return apiError(c, 400, "bad_request", "Bad request");
    }
    // docs/design/player.md: any name that fits the rules, cleaned first (ends trimmed, spaces single).
    if (typeof input.userName !== "string") return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT.length);
    const userName = cleanName(input.userName);
    const problem = nameProblem(userName);
    if (problem) return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT[problem]);
    const { iconId } = input;
    if (!isIconId(iconId)) return apiError(c, 400, "invalid_icon", "Bad icon");
    if (await characterOf(db, farmId)) return apiError(c, 409, "already_exists", "Character already exists");

    try {
      // The character and its starting items are saved together, or not at all (docs/design/items.md). Since
      // docs/design/town.md there are no starting items, and an insert of no rows isn't allowed.
      const character = db
        .insert(characters)
        .values({ farmId, userName, userNameKey: nameKey(userName), iconId, createdAt: now(), ...STARTING_STATS, energyX10: 1 });
      if (STARTING_ITEMS.length === 0) await character;
      else await db.batch([character, db.insert(inventory).values(STARTING_ITEMS.map((item) => ({ farmId, ...item })))]);
    } catch {
      // The unique name index (or a second save racing this one) said no.
      if (await characterOf(db, farmId)) return apiError(c, 409, "already_exists", "Character already exists");
      return apiError(c, 409, "name_taken", TAKEN_TEXT, { suggestion: await unusedName(db) });
    }
    const body: CharacterResponse = {
      character: { userName, iconId, stats: toStats(STARTING_STATS, c.get("realMonth")), date: dateOf(0), level: 1, levelProgress: levelProgress(6) },
    };
    return c.json(body, 201);
  });

  // Profile changes, docs/design/account.md: a new name and/or icon. Your own current name
  // counts as free; the unique index frees the old name as soon as the row changes.
  routes.patch("/", async (c) => {
    const db = getDb(c.env.DB);
    const farmId = c.get("farmId");
    let input: { userName?: unknown; iconId?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    // docs/design/player.md: any name that fits the rules, cleaned first (ends trimmed, spaces single).
    if (typeof input.userName !== "string") return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT.length);
    const userName = cleanName(input.userName);
    const problem = nameProblem(userName);
    if (problem) return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT[problem]);
    const { iconId } = input;
    if (!isIconId(iconId)) return apiError(c, 400, "invalid_icon", "Bad icon");
    const current = await characterOf(db, farmId);
    if (!current) return apiError(c, 404, "not_found", "No character yet");

    try {
      await db
        .update(characters)
        .set({ userName, userNameKey: nameKey(userName), iconId })
        .where(eq(characters.farmId, farmId));
    } catch {
      // The unique name index said no: someone else has this name.
      return apiError(c, 409, "name_taken", TAKEN_TEXT, { suggestion: await unusedName(db) });
    }
    const body: CharacterResponse = {
      character: {
        userName,
        iconId,
        stats: toStats(current, c.get("realMonth")),
        date: dateOf(current.dayCount),
        level: current.level,
        levelProgress: levelProgress(levelSum(await skillXps(c, farmId))),
        ...avatarOf(current),
      },
    };
    return c.json(body);
  });

  // The avatar's outfit, docs/ux/avatar.md (AVATAR-7).
  routes.put("/avatar", async (c) => {
    let input: unknown;
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    if (!isAvatar(input)) return apiError(c, 400, "invalid_avatar", "Pick something from the lists.");
    const db = getDb(c.env.DB);
    const current = await characterOf(db, c.get("farmId"));
    if (!current) return apiError(c, 404, "not_found", "No character yet");
    const avatar = wholeAvatar(input, avatarOf(current).avatar);
    await db
      .update(characters)
      .set({ avatarLook: JSON.stringify(avatar), avatarSkin: avatar.skin, avatarHair: avatar.hair, avatarEyes: avatar.eyes })
      .where(eq(characters.farmId, c.get("farmId")));
    const body: AvatarResponse = { avatar };
    return c.json(body);
  });

  return routes;
}
