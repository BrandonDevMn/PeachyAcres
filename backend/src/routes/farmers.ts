import type { Context } from "hono";
import { Hono } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { SESSION_COOKIE } from "../auth/rules";
import { type AuthEnv, hashToken, randomToken } from "../auth/session";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { LOOKS, type LooksRow, withLooks } from "./avatars";
import type { Farmer, FarmersResponse, Looks } from "../shared/types";

// The farmers of one passkey, docs/design/account.md (ACCOUNT-18 to ACCOUNT-23). A farmer is a farm;
// farms of one account share account_id (a farm with none is its own account). The session stays on
// one farm at a time, so everything else under /api/v1/me still knows only that one (BE-11). The id
// a page names is checked against the session's own account (BE-25).

export const MAX_FARMERS = balance.account.maxFarmers;

const ACCOUNT = "coalesce(account_id, id)";
/** Every farm in the same account as farm ?1. */
const SAME = `${ACCOUNT} = (select ${ACCOUNT} from farms where id = ?1)`;

const currentToken = async (c: Context<AuthEnv>) => hashToken(getCookie(c, SESSION_COOKIE)!); // requireSession checked it

/** The account's farmers who have a character, oldest first. */
export async function farmersOf(c: Context<AuthEnv>, farmId: string): Promise<Farmer[]> {
  const { results } = await c.env.DB.prepare(
    `select f.id, ch.user_name as userName, ch.icon_id as iconId, ch.level, fp.name as farmName, ${LOOKS}
       from farms f join characters ch on ch.farm_id = f.id left join farm_profiles fp on fp.farm_id = f.id
      where coalesce(f.account_id, f.id) = (select ${ACCOUNT} from farms where id = ?1)
      order by f.created_at, f.rowid`,
  )
    .bind(farmId)
    .all<Omit<Farmer, "current" | keyof Looks> & LooksRow>();
  return results.map((f) => ({ ...withLooks(f), current: f.id === farmId }));
}

/** The account's farms where nobody made a character: a farmer started and left. */
export async function unfinishedOf(c: Context<AuthEnv>, farmId: string): Promise<string[]> {
  const { results } = await c.env.DB.prepare(`select id from farms where ${SAME} and id not in (select farm_id from characters) order by created_at, rowid`).bind(farmId).all<{ id: string }>();
  return results.map((r) => r.id);
}

/** Moves this session to another farm, remembering when the one it leaves was last played (ADMIN-3). */
export const moveSession = (c: Context<AuthEnv>, tokenHash: string, from: string, to: string, now: number) => [
  c.env.DB.prepare("update farms set last_played_at = ?2 where id = ?1").bind(from, now),
  c.env.DB.prepare("update sessions set farm_id = ?2 where token_hash = ?1").bind(tokenHash, to),
];

const view = async (c: Context<AuthEnv>, farmId: string): Promise<FarmersResponse> => ({ farmers: await farmersOf(c, farmId), max: MAX_FARMERS });

export function farmerRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => c.json(await view(c, c.get("farmId"))));

  // ACCOUNT-21: a new farmer, or the one that was started and left. The insert carries the limit, so
  // taps at once can't pass it. Then the session moves there and character setup follows.
  routes.post("/", async (c) => {
    const farmId = c.get("farmId");
    const made = await c.env.DB.prepare(
      `insert into farms (id, created_at, account_id)
         select ?2, ?3, (select ${ACCOUNT} from farms where id = ?1)
          where (select count(*) from farms where ${SAME}) < ?4
            and not exists (select 1 from farms where ${SAME} and id not in (select farm_id from characters))`,
    )
      .bind(farmId, randomToken(), now(), MAX_FARMERS)
      .run();
    const [next] = await unfinishedOf(c, farmId);
    if (!made.meta.changes && !next) return apiError(c, 409, "farmers_full", `You can have up to ${MAX_FARMERS} farmers.`);
    if (next !== farmId) await c.env.DB.batch(moveSession(c, await currentToken(c), farmId, next!, now()));
    return c.json(await view(c, next!), 201);
  });

  // ACCOUNT-20: play another farmer of this account. The passkey opens that one from now on.
  routes.post("/switches", async (c) => {
    const farmId = c.get("farmId");
    let input: { farmerId?: unknown } | null;
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const to = (await farmersOf(c, farmId)).find((f) => f.id === input?.farmerId);
    if (!to) return apiError(c, 404, "not_found", "No such farmer");
    if (to.id !== farmId) {
      await c.env.DB.batch([
        ...moveSession(c, await currentToken(c), farmId, to.id, now()),
        c.env.DB.prepare(`update passkeys set farm_id = ?2 where farm_id in (select id from farms where ${SAME})`).bind(farmId, to.id),
      ]);
    }
    return c.json(await view(c, to.id));
  });

  return routes;
}

/** ACCOUNT-18: log out. Ends this session only; other phones stay signed in, and nothing else changes. */
export function sessionRoutes(now: () => number) {
  const routes = new Hono<AuthEnv>();
  routes.delete("/", async (c) => {
    await c.env.DB.batch([
      c.env.DB.prepare("update farms set last_played_at = ?2 where id = ?1").bind(c.get("farmId"), now()),
      c.env.DB.prepare("delete from sessions where token_hash = ?").bind(await currentToken(c)),
    ]);
    deleteCookie(c, SESSION_COOKIE, { path: "/", secure: true, httpOnly: true, sameSite: "Lax" });
    return c.body(null, 204);
  });
  return routes;
}
