import type { MiddlewareHandler } from "hono";
import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { BLESSING_TEXT, blessingName, realMonthOf } from "../game/blessings";
import type { BlessingResponse } from "../shared/types";

// Monthly blessings, docs/specs/042-monthly-blessings.md.

/** GET /api/v1/blessing: this month's blessing, for the News Board. Needs no session. */
export function blessingRoutes(now: () => number) {
  const routes = new Hono();
  routes.get("/", (c) => {
    const month = realMonthOf(now());
    const name = blessingName(month);
    const text = BLESSING_TEXT[month];
    const body: BlessingResponse = { month, blessing: name && text ? { month, name, text } : null };
    return c.json(body);
  });
  return routes;
}

/**
 * For every /me call: notes the real month, and cuts energy and health that are above this
 * month's maximum down to it (the January and February bonus ends with its month). The WHERE
 * makes it change nothing unless something is over. The same sums as energyMaxFor/healthMaxFor.
 */
export function blessingMonth(now: () => number): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const month = realMonthOf(now());
    c.set("realMonth", month);
    const e = month === 1 ? 1 : 0;
    const h = month === 2 ? 1 : 0;
    await c.env.DB.prepare(
      `update characters
          set energy = min(energy, energy_max + (energy_max / 10) * ?1),
              health = min(health, health_max + (health_max / 10) * ?2)
        where farm_id = ?3
          and (energy > energy_max + (energy_max / 10) * ?1 or health > health_max + (health_max / 10) * ?2)`,
    )
      .bind(e, h, c.get("farmId"))
      .run();
    await next();
  };
}
