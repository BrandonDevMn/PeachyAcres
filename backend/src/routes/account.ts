import { eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { SESSION_COOKIE } from "../auth/rules";
import { forgetGifts } from "./gifts";
import { leaveStatements } from "./guilds";
import { leaveRoom } from "./rooms";
import { type AuthEnv, hashToken } from "../auth/session";
import type { FarmerDeletedResponse } from "../shared/types";
import { farmersOf, unfinishedOf } from "./farmers";
import { getDb } from "../db/client";
import { characters, farmProfiles, farms, fieldSlots, inventory, passkeys, sessions, admins, battles, chickens, communityGifts, coopTroughs, cows, mail, plotSlots, skills, troughs, blackjackHands, solitaireGames, solitaireWins, hayRuns, miniRounds, workbenches, kitchens, smelters, alchemyStands, creameries, magicTables, aquariums, aquariumFish, bonfires, fishCatches, dogs, jobBoards, jobs, delves, mineBosses, stages, toolPicks, tools, townHearts } from "../db/schema";

// Delete this farmer, docs/design/account.md: DELETE /api/v1/me (ACCOUNT-13). Erases this farm only,
// in one write, and leaves the account's other farmers alone. Mounted behind the session check.

function eraseStatements(db: ReturnType<typeof getDb>, farmId: string) {
  return [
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
    db.delete(solitaireGames).where(eq(solitaireGames.farmId, farmId)), // docs/design/casino.md
    db.delete(solitaireWins).where(eq(solitaireWins.farmId, farmId)), // docs/ux/solitaire.md
    db.delete(hayRuns).where(eq(hayRuns.farmId, farmId)), // docs/design/hay-there.md
    db.delete(miniRounds).where(eq(miniRounds.farmId, farmId)), // docs/design/mini-games.md
    db.delete(workbenches).where(eq(workbenches.farmId, farmId)), // docs/design/crafting.md
    db.delete(kitchens).where(eq(kitchens.farmId, farmId)), // docs/design/kitchen.md
    db.delete(smelters).where(eq(smelters.farmId, farmId)), // docs/design/smelters.md
    db.delete(creameries).where(eq(creameries.farmId, farmId)), // docs/design/creameries.md
    db.delete(alchemyStands).where(eq(alchemyStands.farmId, farmId)), // docs/design/alchemy.md
    db.delete(magicTables).where(eq(magicTables.farmId, farmId)), // docs/design/magic.md
    db.delete(aquariumFish).where(eq(aquariumFish.farmId, farmId)), // docs/design/aquarium.md
    db.delete(aquariums).where(eq(aquariums.farmId, farmId)), // docs/design/aquarium.md
    db.delete(bonfires).where(eq(bonfires.farmId, farmId)), // docs/design/bonfire.md
    db.delete(fishCatches).where(eq(fishCatches.farmId, farmId)), // docs/design/fishing.md
    db.delete(dogs).where(eq(dogs.farmId, farmId)), // docs/design/dogs.md
    db.delete(jobs).where(eq(jobs.farmId, farmId)), // docs/design/news-board.md
    db.delete(jobBoards).where(eq(jobBoards.farmId, farmId)), // docs/design/news-board.md
    db.delete(townHearts).where(eq(townHearts.farmId, farmId)), // docs/design/news-board.md
    db.delete(delves).where(eq(delves.farmId, farmId)), // docs/design/delving.md
    db.delete(mineBosses).where(eq(mineBosses.farmId, farmId)), // docs/design/mine-bosses.md
    db.delete(stages).where(eq(stages.farmId, farmId)), // docs/design/stages.md
    db.delete(toolPicks).where(eq(toolPicks.farmId, farmId)), // docs/design/skills.md
    db.delete(tools).where(eq(tools.farmId, farmId)), // docs/design/skills.md
    db.delete(inventory).where(eq(inventory.farmId, farmId)),
    db.delete(farmProfiles).where(eq(farmProfiles.farmId, farmId)),
    db.delete(characters).where(eq(characters.farmId, farmId)),
    db.delete(sessions).where(eq(sessions.farmId, farmId)),
    db.delete(farms).where(eq(farms.id, farmId)),
  ] as const;
}

export function accountRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();

  routes.delete("/", async (c) => {
    const db = getDb(c.env.DB);
    const farmId = c.get("farmId");
    const others = (await farmersOf(c, farmId)).filter((f) => f.id !== farmId);
    // docs/design/guilds.md: out of every guild first, which hands on or closes the ones they led (GUILD-7). And out of their room.
    await c.env.DB.batch([...leaveStatements(c.env.DB, farmId), ...forgetGifts(c.env.DB, farmId), ...leaveRoom(c.env.DB, farmId)]);
    const next = others[0];
    if (next) {
      // This session and the passkey go to the account's oldest farmer left; the page then asks who's playing.
      const token = await hashToken(getCookie(c, SESSION_COOKIE)!);
      await db.batch([
        db.update(sessions).set({ farmId: next.id }).where(eq(sessions.tokenHash, token)),
        db.update(passkeys).set({ farmId: next.id }).where(eq(passkeys.farmId, farmId)),
        // The first farm's id names the account. The others carry it themselves, so it can go.
        ...eraseStatements(db, farmId),
      ]);
      const body: FarmerDeletedResponse = { farmersLeft: others.length };
      return c.json(body);
    }
    // The last farmer: the passkey goes too, with any farmer that was started and left without a character.
    const unfinished = (await unfinishedOf(c, farmId)).filter((id) => id !== farmId);
    await db.batch([
      db.delete(passkeys).where(inArray(passkeys.farmId, [farmId, ...unfinished])),
      ...eraseStatements(db, farmId),
      ...unfinished.flatMap((id) => eraseStatements(db, id)),
    ]);
    deleteCookie(c, SESSION_COOKIE, { path: "/", secure: true, httpOnly: true, sameSite: "Lax" });
    return c.body(null, 204);
  });

  return routes;
}
