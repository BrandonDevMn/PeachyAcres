import type { MiddlewareHandler } from "hono";
import { siteFor } from "../auth/rules";
import { apiError } from "./errors";

// Same-site check, docs/specs/024-player-isolation.md rules 4 and 5. A change (anything but GET,
// HEAD, OPTIONS) that names another website as its Origin is refused before it does anything.
// Browsers always send Origin on changes, so a forged request from another site carries one.

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Is this Origin the game's own address (the passkey site list, spec 002)? */
export function isOwnOrigin(origin: string, allowLocalhost: string | undefined): boolean {
  return siteFor(allowLocalhost).origins.includes(origin);
}

export function sameSiteOnly(): MiddlewareHandler<{ Bindings: Cloudflare.Env }> {
  return async (c, next) => {
    const origin = c.req.header("Origin");
    if (!READS.has(c.req.method) && origin !== undefined && !isOwnOrigin(origin, c.env.ALLOW_LOCALHOST)) {
      return apiError(c, 403, "forbidden_origin", "Requests must come from Peachy Acres.");
    }
    await next();
  };
}
