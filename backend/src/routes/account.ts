import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie } from "hono/cookie";
import { SESSION_COOKIE } from "../auth/rules";
import { leaveStatements } from "./guilds";
import type { AuthEnv } from "../auth/session";
import { getDb } from "../db/client";
import { characters, farmProfiles, farms, fieldSlots, inventory, passkeys, sessions, admins, battles, chickens, communityGifts, coopTroughs, cows, mail, plotSlots, skills, troughs, blackjackHands, dogs, jobBoards, jobs, stages, townHearts } from "../db/schema";

// Delete my character, docs/design/account.md: DELETE /api/v1/me (ACCOUNT-13). Erases
// this farm only, in one write. Mounted behind the session check.
export function accountRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.delete("/", async (c) => {
    const db = getDb(c.env.DB);
    const farmId = c.get("farmId");
    // docs/design/guilds.md: out of every guild first, which hands on or closes the ones they led (GUILD-7).
    await c.env.DB.batch(leaveStatements(c.env.DB, farmId));
    await db.batch([
      db.delete(battles).where(eq(battles.farmId, farmId)), // docs/design/combat.md
      db.delete(communityGifts).where(eq(communityGifts.farmId, farmId)), // docs/design/community.md
      db.delete(mail).where(eq(mail.farmId, farmId)), // docs/design/community.md
      db.delete(fieldSlots).where(eq(fieldSlots.farmId, farmId)), // docs/design/farming.md
      db.delete(plotSlots).where(eq(plotSlots.farmId, farmId)), // docs/design/farming.md
      db.delete(cows).where(eq(cows.farmId, farmId)), // docs/design/animals.md
      db.delete(chickens).where(eq(chickens.farmId, farmId)), // docs/design/animals.md
      db.delete(coopTroughs).where(eq(coopTroughs.farmId, farmId)), // docs/design/animals.md
      db.delete(admins).where(eq(admins.farmId, farmId)), // docs/design/admin.md (the admin log keeps its copied names)
      db.delete(troughs).where(eq(troughs.farmId, farmId)), // docs/design/animals.md
      db.delete(skills).where(eq(skills.farmId, farmId)), // docs/design/skills.md
      db.delete(blackjackHands).where(eq(blackjackHands.farmId, farmId)), // docs/design/casino.md
      db.delete(dogs).where(eq(dogs.farmId, farmId)), // docs/design/dogs.md
      db.delete(jobs).where(eq(jobs.farmId, farmId)), // docs/design/news-board.md
      db.delete(jobBoards).where(eq(jobBoards.farmId, farmId)), // docs/design/news-board.md
      db.delete(townHearts).where(eq(townHearts.farmId, farmId)), // docs/design/news-board.md
      db.delete(stages).where(eq(stages.farmId, farmId)), // docs/design/stages.md
      db.delete(inventory).where(eq(inventory.farmId, farmId)),
      db.delete(farmProfiles).where(eq(farmProfiles.farmId, farmId)),
      db.delete(characters).where(eq(characters.farmId, farmId)),
      db.delete(sessions).where(eq(sessions.farmId, farmId)),
      db.delete(passkeys).where(eq(passkeys.farmId, farmId)),
      db.delete(farms).where(eq(farms.id, farmId)),
    ]);
    deleteCookie(c, SESSION_COOKIE, { path: "/", secure: true, httpOnly: true, sameSite: "Lax" });
    return c.body(null, 204);
  });

  return routes;
}
