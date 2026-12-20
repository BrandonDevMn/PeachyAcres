import { and, eq, gt } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { getDb } from "../db/client";
import { apiError } from "../http/errors";
import { sessions } from "../db/schema";
import { SESSION_COOKIE, SESSION_TTL_MS } from "./rules";

export type AuthEnv = {
  Bindings: Cloudflare.Env;
  Variables: { farmId: string; /** docs/design/time.md: the real month, set for every /me call. */ realMonth: import("../shared/types").RealMonth };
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

/**
 * Lets a request through only with a valid session, and pushes the session back to the full
 * 365 days on every visit. Otherwise answers 401.
 */
export function requireSession(now: () => number): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (!token) return apiError(c, 401, "not_signed_in", "Not signed in");
    const db = getDb(c.env.DB);
    const at = now();
    const tokenHash = await hashToken(token);
    const [row] = await db
      .update(sessions)
      .set({ expiresAt: at + SESSION_TTL_MS })
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, at)))
      .returning({ farmId: sessions.farmId });
    if (!row) return apiError(c, 401, "not_signed_in", "Not signed in");
    writeCookie(c, token);
    c.set("farmId", row.farmId);
    await next();
  };
}
