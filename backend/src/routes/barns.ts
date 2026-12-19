import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { STALLS, barnCost, shortfall } from "../game/barns";
import { inventoryView } from "../game/inventory";
import { apiError } from "../http/errors";
import type { BarnBuildResponse, BarnsResponse } from "../shared/types";

// Barns, docs/specs/045-carpenter-and-barns.md. Mounted at /api/v1/me/barns. Walter McHammer's
// page builds them with POST; the farm's Barns menu reads them.

async function barnsOf(c: Context<AuthEnv>, farmId: string): Promise<number | null> {
  const row = await c.env.DB.prepare("select barns from characters where farm_id = ?").bind(farmId).first<{ barns: number }>();
  return row ? row.barns : null;
}

const view = (owned: number): BarnsResponse => ({
  barns: Array.from({ length: owned }, (_, i) => ({ barn: i + 1, stalls: Array.from({ length: STALLS }, () => null), trough: 0 })),
  nextCost: barnCost(owned + 1),
});

const NAMES = { "oak-wood": "Oak Wood", stone: "Stone", gold: "Gold" } as const;

export function barnRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const owned = await barnsOf(c, c.get("farmId"));
    if (owned === null) return apiError(c, 404, "not_found", "No character yet");
    return c.json(view(owned));
  });

  // Rule 2: build the next barn. The barn first, only if all three are there and the count is still
  // one less; then each item goes, only if this request's mark is on the character.
  routes.post("/", async (c) => {
    let input: { barn?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const barn = input.barn;
    if (typeof barn !== "number" || !Number.isInteger(barn) || barn < 1) return apiError(c, 400, "bad_request", "Bad barn");
    const farmId = c.get("farmId");
    const owned = await barnsOf(c, farmId);
    if (owned === null) return apiError(c, 404, "not_found", "No character yet");
    if (barn <= owned) return apiError(c, 409, "already_have", `You already have Barn ${barn}.`);
    if (barn > owned + 1) return apiError(c, 400, "bad_request", "Build the barns in order.");
    const cost = barnCost(barn);
    const mark = randomToken();
    const has = (item: string) => `exists (select 1 from inventory where farm_id = ?1 and item_id = '${item}' and quantity >= ?4)`;
    const built = "exists (select 1 from characters where farm_id = ?1 and barns_mark = ?2)";
    const each = cost.gold; // the three amounts are the same
    const [added] = await c.env.DB.batch([
      c.env.DB.prepare(
        `update characters set barns = ?3, barns_mark = ?2 where farm_id = ?1 and barns = ?3 - 1
           and ${has("oak-wood")} and ${has("stone")} and ${has("gold")}`,
      ).bind(farmId, mark, barn, each),
      // For each item, the last ones' row is deleted before subtracting (the Bag never holds a 0).
      ...(["oak-wood", "stone", "gold"] as const).flatMap((item) => [
        c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?3 and quantity = ?4 and ${built}`).bind(farmId, mark, item, each),
        c.env.DB.prepare(`update inventory set quantity = quantity - ?4 where farm_id = ?1 and item_id = ?3 and quantity > ?4 and ${built}`).bind(
          farmId,
          mark,
          item,
          each,
        ),
      ]),
    ]);
    if (!added!.meta.changes) {
      if ((await barnsOf(c, farmId))! >= barn) return apiError(c, 409, "already_have", `You already have Barn ${barn}.`);
      const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?").bind(farmId).all<{ itemId: string; quantity: number }>();
      const have = Object.fromEntries(results.map((r) => [r.itemId, r.quantity]));
      const missing = shortfall(have, cost).map((s) => `${s.missing} more ${NAMES[s.itemId]}`);
      return apiError(c, 409, "not_enough", `You need ${missing.join(", ")}.`);
    }
    const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?").bind(farmId).all<{ itemId: string; quantity: number }>();
    const body: BarnBuildResponse = { ...view(barn), items: inventoryView(results) };
    return c.json(body, 201);
  });

  return routes;
}
