import { and, eq, gt, sql } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { getDb } from "../db/client";
import { apiError } from "../http/errors";
import { sessions } from "../db/schema";
import { SESSION_COOKIE, SESSION_TTL_MS } from "./rules";

export type AuthEnv = {
  Bindings: Cloudflare.Env;
  Variables: { farmId: string; /** The passkey's account (ACCOUNT-20), what the limits count (BE-15). */ accountId: string; /** docs/design/time.md: the real month, set for every /me call. */ realMonth: import("../shared/types").RealMonth };
};

/** Random id or token, base64url, 32 bytes. */
export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Sessions are stored by the SHA-256 of their token, never the token itself. */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function writeCookie(c: Context, token: string) {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

/** Starts a new session for a farm and sets the cookie. */
export async function startSession(c: Context, farmId: string, now: number): Promise<void> {
  const token = randomToken();
  await getDb(c.env.DB)
    .insert(sessions)
    .values({ tokenHash: await hashToken(token), farmId, createdAt: now, expiresAt: now + SESSION_TTL_MS });
  writeCookie(c, token);
}

/** The account a request is signed in to, without touching its session; undefined when signed out (or the database is down). */
export async function accountOf(c: Context<{ Bindings: Cloudflare.Env }>, now: number): Promise<string | undefined> {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return undefined;
  try {
    const row = await c.env.DB.prepare(
      "select coalesce(f.account_id, f.id) as accountId from sessions s join farms f on f.id = s.farm_id where s.token_hash = ? and s.expires_at > ?",
    )
      .bind(await hashToken(token), now)
      .first<{ accountId: string }>();
    return row?.accountId;
  } catch {
    return undefined;
  }
}

/**
 * Lets a request through only with a valid session, and pushes the session back to the full
 * 365 days on every visit. Otherwise answers 401, or what `signedOut` answers first (BE-15: the
 * address is over its limit).
 */
export function requireSession(now: () => number, signedOut: (c: Context<AuthEnv>) => Promise<Response | null> = async () => null): MiddlewareHandler<AuthEnv> {
  const refuse = async (c: Context<AuthEnv>) => (await signedOut(c)) ?? apiError(c, 401, "not_signed_in", "Not signed in");
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (!token) return refuse(c);
    const db = getDb(c.env.DB);
    const at = now();
    const tokenHash = await hashToken(token);
    const [row] = await db
      .update(sessions)
      .set({ expiresAt: at + SESSION_TTL_MS })
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, at)))
      .returning({ farmId: sessions.farmId, accountId: sql<string>`(select coalesce(account_id, id) from farms where id = farm_id)` });
    if (!row) return refuse(c);
    writeCookie(c, token);
    c.set("farmId", row.farmId);
    c.set("accountId", row.accountId);
    await next();
  };
}
