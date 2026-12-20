import type { Context, MiddlewareHandler } from "hono";
import { apiError } from "./errors";

// Rate limits, docs/tech/backend.md (BE-15 to BE-18). Cloudflare's rate limiter counts per 60 seconds;
// the numbers here must match the "ratelimits" bindings in wrangler.jsonc (a test checks).

export const RATE_LIMITS = { signIn: 20, player: 120, names: 30 } as const;
export const RATE_PERIOD_SECONDS = 60;
export const RATE_LIMITED_MESSAGE = "Too many requests. Wait a minute and try again.";

export type LimiterName = keyof typeof RATE_LIMITS;
export type Limiters = Partial<Record<LimiterName, RateLimit>>;

/** The real limiters: the Worker's rate-limit bindings. Tests pass their own. */
export function bindingLimiters(env: Cloudflare.Env): Limiters {
  return { signIn: env.SIGN_IN_LIMIT, player: env.PLAYER_LIMIT, names: env.NAMES_LIMIT };
}

/**
 * Counts the request against one limiter under a key and answers 429 when over (rule 3).
 * No limiter or no key lets the request through, and so does a limiter that fails, so the game
 * stays playable (edge cases).
 */
export function rateLimit<E extends { Bindings: Cloudflare.Env }>(
  limiters: (env: Cloudflare.Env) => Limiters,
  name: LimiterName,
  keyOf: (c: Context<E>) => string | undefined,
): MiddlewareHandler<E> {
  return async (c, next) => {
    const limiter = limiters(c.env)[name];
    const key = keyOf(c);
    if (limiter && key) {
      let allowed = true;
      try {
        allowed = (await limiter.limit({ key: `${name}:${key}` })).success;
      } catch {
        allowed = true;
      }
      if (!allowed) {
        c.header("Retry-After", String(RATE_PERIOD_SECONDS));
        return apiError(c, 429, "rate_limited", RATE_LIMITED_MESSAGE);
      }
    }
    await next();
  };
}

/**
 * The caller's address for the sign-in limit. Cloudflare always sets this header on real
 * requests. It is only handed to the limiter as a key: never stored or logged (rule 5).
 */
export function clientAddress(c: Context): string | undefined {
  return c.req.header("CF-Connecting-IP");
}
