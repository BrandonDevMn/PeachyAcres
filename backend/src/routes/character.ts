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
import { BODY_FIELDS, clothesIn, isAvatar, wholeAvatar } from "../shared/avatar";
import type { AvatarResponse, CharacterResponse, NameSuggestionResponse } from "../shared/types";
import { savedAvatar } from "./avatars";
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

/** What `icon_id` holds for a farmer made since profile pictures went (AVATAR-29): pages from before still show one. */
const NO_PICTURE = "farmer";

const avatarOf = (row: typeof characters.$inferSelect) => {
  const avatar = savedAvatar(row);
  return avatar ? { avatar } : {};
};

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
    let input: { userName?: unknown; iconId?: unknown; avatar?: unknown };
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
    const { iconId = NO_PICTURE } = input;
    if (!isIconId(iconId)) return apiError(c, 400, "invalid_icon", "Bad icon");
    // PLAYER-2: the body they made, in the clothes everyone starts with. A page from before sends none.
    if (input.avatar !== undefined && !isAvatar(input.avatar)) return apiError(c, 400, "invalid_avatar", "Pick something from the lists.");
    const sent = input.avatar as Record<string, unknown> | undefined;
    const avatar = sent && wholeAvatar(Object.fromEntries(BODY_FIELDS.map((f) => [f, sent[f]])));
    if (await characterOf(db, farmId)) return apiError(c, 409, "already_exists", "Character already exists");

    try {
      // The character and its starting items are saved together, or not at all (docs/design/items.md).
      const character = db
        .insert(characters)
        .values({ farmId, userName, userNameKey: nameKey(userName), iconId, createdAt: now(), ...STARTING_STATS, energyX10: 1, clothed: 1, ...(avatar ? { avatarLook: JSON.stringify(avatar) } : {}) });
      await db.batch([character, db.insert(inventory).values(STARTING_ITEMS.map((item) => ({ farmId, ...item })))]);
    } catch {
      // The unique name index (or a second save racing this one) said no.
      if (await characterOf(db, farmId)) return apiError(c, 409, "already_exists", "Character already exists");
      return apiError(c, 409, "name_taken", TAKEN_TEXT, { suggestion: await unusedName(db) });
    }
    const body: CharacterResponse = {
      character: { userName, iconId, stats: toStats(STARTING_STATS, c.get("realMonth")), date: dateOf(0), level: 1, levelProgress: levelProgress(6), ...(avatar ? { avatar } : {}) },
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
    if (input.iconId !== undefined && !isIconId(input.iconId)) return apiError(c, 400, "invalid_icon", "Bad icon");
    const current = await characterOf(db, farmId);
    if (!current) return apiError(c, 404, "not_found", "No character yet");
    const iconId = (input.iconId as string | undefined) ?? current.iconId;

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
    // AVATAR-21: only what they own, checked in the same statement, so nothing can be given away in between.
    const { meta } = await c.env.DB.prepare(
      `update characters set avatar_look = ?2, avatar_skin = ?3, avatar_hair = ?4, avatar_eyes = ?5 where farm_id = ?1
          and not exists (select 1 from json_each(?6) where value not in (select item_id from inventory where farm_id = ?1))`,
    )
      .bind(c.get("farmId"), JSON.stringify(avatar), avatar.skin, avatar.hair, avatar.eyes, JSON.stringify(clothesIn(avatar)))
      .run();
    if (!meta.changes) return apiError(c, 409, "not_owned", "You don't have that to wear.");
    const body: AvatarResponse = { avatar };
    return c.json(body);
  });

  return routes;
}
