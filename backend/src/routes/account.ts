import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie } from "hono/cookie";
import { SESSION_COOKIE } from "../auth/rules";
import { type AuthEnv, requireSession } from "../auth/session";
import { getDb } from "../db/client";
import { characters, farmProfiles, farms, inventory, passkeys, sessions } from "../db/schema";

// Delete my character, docs/specs/009-settings.md rule 4. Erases this farm only, in one write.
export function accountRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();
  routes.use("*", requireSession(now));

  routes.delete("/", async (c) => {
    const db = getDb(c.env.DB);
    const farmId = c.get("farmId");
    await db.batch([
      db.delete(inventory).where(eq(inventory.farmId, farmId)),
      db.delete(farmProfiles).where(eq(farmProfiles.farmId, farmId)),
      db.delete(characters).where(eq(characters.farmId, farmId)),
      db.delete(sessions).where(eq(sessions.farmId, farmId)),
      db.delete(passkeys).where(eq(passkeys.farmId, farmId)),
      db.delete(farms).where(eq(farms.id, farmId)),
    ]);
    deleteCookie(c, SESSION_COOKIE, { path: "/", secure: true, httpOnly: true, sameSite: "Lax" });
    return c.json({ deleted: true });
  });

  return routes;
}
