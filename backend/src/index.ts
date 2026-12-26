import { sql } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { authRoutes } from "./auth/routes";
import { type AuthEnv, accountOf, requireSession } from "./auth/session";
import { blessingMonth, blessingRoutes } from "./routes/blessing";
import { communityRoutes, mailRoutes } from "./routes/community";
import { COOP, animalRoutes, barnRoutes, buildingRoutes, cowRoutes } from "./routes/barns";
import { adminRoutes, isAdmin } from "./routes/admin";
import { getDb } from "./db/client";
import type { RandomInt } from "./game/character";
import { apiError } from "./http/errors";
import { type Limiters, bindingLimiters, clientAddress, overLimit, rateLimit } from "./http/rate-limit";
import { sameSiteOnly } from "./http/same-site";
import { accountRoutes } from "./routes/account";
import { characterRoutes, cryptoRandomInt } from "./routes/character";
import { farmRoutes } from "./routes/farm";
import { farmerRoutes, sessionRoutes } from "./routes/farmers";
import { fishRoutes } from "./routes/fish";
import { fishingRoutes } from "./routes/fishing";
import { inventoryRoutes } from "./routes/inventory";
import { sleepRoutes } from "./routes/sleep";
import { fieldRoutes, plotRoutes } from "./routes/field";
import { clothierRoutes } from "./routes/clothier";
import { merchantRoutes } from "./routes/merchant";
import { miningRoutes } from "./routes/mining";
import { foragingRoutes } from "./routes/foraging";
import { battleRoutes } from "./routes/battle";
import { delvingRoutes } from "./routes/delving";
import { stageRoutes } from "./routes/stages";
import { skillRoutes } from "./routes/skills";
import { solitaireRoutes } from "./routes/solitaire";
import { toolRoutes } from "./routes/tools";
import { miniGameRoutes } from "./routes/mini-games";
import { casinoRoutes } from "./routes/casino";
import { dogRoutes } from "./routes/dogs";
import { guildRoutes } from "./routes/guilds";
import { jobRoutes } from "./routes/jobs";
import { roomRoutes } from "./routes/rooms";
import { magicRoutes } from "./routes/magic";
import { alchemyRoutes, creameryRoutes, smelterRoutes } from "./routes/overnight";
import { aquariumRoutes } from "./routes/aquarium";
import { bonfireRoutes } from "./routes/bonfire";
import { KITCHEN, WORKBENCH, craftingRoutes } from "./routes/workbench";
import { BUILD_INFO } from "./shared/build-info";
import type { HealthResponse, SignedInResponse } from "./shared/types";

// The API, docs/tech/backend.md: everything under /api/v1, the signed-in player's things
// under /api/v1/me, one error shape, and nothing cached.

/**
 * Builds the API. "now", the random source and the rate limiters are passed in so tests control
 * them.
 */
export function createApp(
  now: () => number = Date.now,
  randomInt: RandomInt = cryptoRandomInt,
  limiters: (env: Cloudflare.Env) => Limiters = bindingLimiters,
  // docs/design/combat.md: battle dice are their own stream, so the gathers' dice stay as they were.
  battleInt: RandomInt = () => 0,
) {
  const app = new Hono<{ Bindings: Cloudflare.Env }>();
  const v1 = new Hono<{ Bindings: Cloudflare.Env }>();

  // Rule 5: no API answer is ever cached, "not found" included.
  app.use("/api/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  // docs/tech/backend.md: changes from other websites are refused.
  app.use("/api/*", sameSiteOnly());
  // BE-15: signed out, everything counts against the address; signed in, against the passkey's
  // account. /me and /admin count for themselves once their session is read, so it's read only once.
  const signedOut = <E extends { Bindings: Cloudflare.Env }>(c: Context<E>) => overLimit(c, limiters, "signedOut", clientAddress(c));
  app.use("/api/*", async (c, next) => {
    if (/^\/api\/v1\/(me|admin)(\/|$)/.test(c.req.path)) return next();
    // Sign-in always counts against the address.
    const account = c.req.path.startsWith("/api/v1/auth/") ? undefined : await accountOf(c, now());
    return (account ? await overLimit(c, limiters, "player", account) : await signedOut(c)) ?? next();
  });

  v1.get("/health", async (c) => {
    const db = getDb(c.env.DB);
    const row = await db.get<{ ok: number }>(sql`select 1 as ok`);
    const body: HealthResponse = { ok: true, db: row?.ok === 1 };
    return c.json(body);
  });

  // Build stamp for the Info page (docs/design/account.md). No session needed.
  v1.get("/version", (c) => c.json(BUILD_INFO));

  // Passkey sign-in (docs/tech/backend.md BE-19 to BE-23). These keep the usual passkey action names.
  v1.route("/auth", authRoutes(now));

  // This month's blessing, docs/design/time.md (the same for everyone; no session needed).
  v1.route("/blessing", blessingRoutes(now));

  // Everything about the signed-in player needs a session.
  const me = new Hono<AuthEnv>();
  me.use("*", requireSession(now, signedOut));
  // Limited per account, docs/tech/backend.md BE-15. Name suggestions also count against their own, smaller limit.
  const accountKey = (c: { get: (key: "accountId") => string }) => c.get("accountId");
  me.use("*", rateLimit<AuthEnv>(limiters, "player", accountKey));
  me.use("*", blessingMonth(now)); // docs/design/time.md
  me.use("/character/name-suggestion", rateLimit<AuthEnv>(limiters, "names", accountKey));
  me.use("/farm/name-suggestion", rateLimit<AuthEnv>(limiters, "names", accountKey));
  me.get("/", async (c) => {
    // docs/design/admin.md: admins are told so, to show the Admin panel; nobody else gets the field.
    const body: SignedInResponse = (await isAdmin(c, c.get("farmId"))) ? { signedIn: true, admin: true } : { signedIn: true };
    return c.json(body);
  });
  // GUILD-4: guessing codes is held back by the smaller limit too.
  me.use("/guilds/joins", rateLimit<AuthEnv>(limiters, "names", accountKey));
  me.use("/room/joins", rateLimit<AuthEnv>(limiters, "names", accountKey)); // ROOM-13
  me.route("/", accountRoutes(now));
  me.route("/session", sessionRoutes(now)); // docs/design/account.md
  me.route("/farmers", farmerRoutes(now)); // docs/design/account.md
  me.route("/character", characterRoutes(now, randomInt));
  me.route("/farm", farmRoutes(now, randomInt));
  me.route("/inventory", inventoryRoutes());
  me.route("/fishing", fishingRoutes(randomInt));
  me.route("/fish", fishRoutes()); // docs/ux/fishe-dex.md
  me.route("/sleep", sleepRoutes());
  me.route("/field", fieldRoutes(randomInt)); // docs/design/skills.md: the Farming roll for fruit
  me.route("/gill", merchantRoutes("gill"));
  me.route("/rocky", merchantRoutes("rocky"));
  me.route("/petunia", merchantRoutes("petunia"));
  me.route("/mining", miningRoutes(randomInt, now, battleInt));
  me.route("/battle", battleRoutes(now, battleInt)); // docs/design/combat.md
  me.route("/delving", delvingRoutes(now, battleInt)); // docs/design/delving.md
  me.route("/walter", merchantRoutes("walter")); // docs/design/town.md
  me.route("/timber", merchantRoutes("walter")); // BE-7: pages from before Walter took over the lumber yard
  me.route("/workbench", craftingRoutes(WORKBENCH, now)); // docs/design/crafting.md
  me.route("/kitchen", craftingRoutes(KITCHEN, now)); // docs/design/kitchen.md
  me.route("/smelters", smelterRoutes()); // docs/design/smelters.md
  me.route("/creameries", creameryRoutes()); // docs/design/creameries.md
  me.route("/alchemy", alchemyRoutes()); // docs/design/alchemy.md
  me.route("/magic-table", magicRoutes(now)); // docs/design/magic.md
  me.route("/aquarium", aquariumRoutes(now)); // docs/design/aquarium.md
  me.route("/bonfire", bonfireRoutes(now)); // docs/design/bonfire.md
  me.route("/marnie", merchantRoutes("marnie")); // docs/design/town.md
  me.route("/foraging", foragingRoutes(randomInt)); // docs/design/gathering.md
  me.route("/community", communityRoutes(now)); // docs/design/community.md
  me.route("/mail", mailRoutes(now)); // docs/design/community.md
  me.route("/plots", plotRoutes()); // docs/design/farming.md
  me.route("/skills", skillRoutes()); // docs/design/skills.md
  me.route("/tools", toolRoutes()); // docs/design/skills.md
  me.route("/stages", stageRoutes()); // docs/design/stages.md
  me.route("/mini-games", miniGameRoutes(now, randomInt)); // docs/design/mini-games.md
  me.route("/casino", casinoRoutes(now, randomInt)); // docs/design/casino.md
  me.route("/solitaire", solitaireRoutes()); // docs/ux/solitaire.md
  me.route("/guilds", guildRoutes(now, randomInt)); // docs/design/guilds.md
  me.route("/room", roomRoutes(now, randomInt)); // docs/design/rooms.md
  me.route("/jobs", jobRoutes(randomInt)); // docs/design/news-board.md
  me.route("/dogs", dogRoutes(now, randomInt)); // docs/design/dogs.md
  me.route("/barns", barnRoutes()); // docs/design/animals.md
  me.route("/cows", cowRoutes(now, randomInt)); // docs/design/animals.md
  me.route("/daisy", merchantRoutes("daisy")); // docs/design/animals.md
  me.route("/taylor", clothierRoutes()); // docs/design/town.md
  me.route("/coops", buildingRoutes(COOP)); // docs/design/animals.md
  me.route("/chickens", animalRoutes(COOP, "gatherings", now, randomInt)); // docs/design/animals.md
  v1.route("/me", me);

  // docs/design/admin.md: the admin panel. A session, the per-account rate limit, then admins only (in adminRoutes).
  const admin = new Hono<AuthEnv>();
  admin.use("*", requireSession(now, signedOut));
  admin.use("*", rateLimit<AuthEnv>(limiters, "player", accountKey));
  admin.route("/", adminRoutes(now));
  v1.route("/admin", admin);

  app.route("/api/v1", v1);
  // Rule 1: anything else under /api (including the old addresses) is not found.
  app.notFound((c) => apiError(c, 404, "not_found", "Not found"));
  return app;
}

// Production: real randomness for both the gathers and the battles.
export default createApp(Date.now, cryptoRandomInt, bindingLimiters, cryptoRandomInt);
