import type { Context, MiddlewareHandler } from "hono";
import { apiError } from "./errors";

// Rate limits, docs/tech/backend.md (BE-15 to BE-18). Cloudflare's rate limiter counts per 60 seconds;
// the numbers here must match the "ratelimits" bindings in wrangler.jsonc (a test checks).

export const RATE_LIMITS = { signedOut: 20, player: 120, names: 30 } as const;
export const RATE_PERIOD_SECONDS = 60;
export const RATE_LIMITED_MESSAGE = "Too many requests. Wait a minute and try again.";

export type LimiterName = keyof typeof RATE_LIMITS;
export type Limiters = Partial<Record<LimiterName, RateLimit>>;

/** The real limiters: the Worker's rate-limit bindings. Tests pass their own. */
export function bindingLimiters(env: Cloudflare.Env): Limiters {
  return { signedOut: env.SIGNED_OUT_LIMIT, player: env.PLAYER_LIMIT, names: env.NAMES_LIMIT };
}

/**
 * Counts the request against one limiter under a key: a 429 answer when over (BE-16), else null.
 * No limiter or no key lets the request through, and so does a limiter that fails, so the game
 * stays playable (BE-17).
 */
export async function overLimit<E extends { Bindings: Cloudflare.Env }>(
  c: Context<E>,
  limiters: (env: Cloudflare.Env) => Limiters,
  name: LimiterName,
  key: string | undefined,
): Promise<Response | null> {
  const limiter = limiters(c.env)[name];
  if (!limiter || !key) return null;
  try {
    if ((await limiter.limit({ key: `${name}:${key}` })).success) return null;
  } catch {
    return null;
  }
  c.header("Retry-After", String(RATE_PERIOD_SECONDS));
  return apiError(c, 429, "rate_limited", RATE_LIMITED_MESSAGE);
}

/** overLimit as a middleware. */
export function rateLimit<E extends { Bindings: Cloudflare.Env }>(
  limiters: (env: Cloudflare.Env) => Limiters,
  name: LimiterName,
  keyOf: (c: Context<E>) => string | undefined,
): MiddlewareHandler<E> {
  return async (c, next) => (await overLimit(c, limiters, name, keyOf(c))) ?? next();
}

/**
 * The caller's address for the signed-out limit. Cloudflare always sets this header on real
 * requests. It is only handed to the limiter as a key: never stored or logged (BE-18).
 */
export function clientAddress(c: Context): string | undefined {
  return c.req.header("CF-Connecting-IP");
}
