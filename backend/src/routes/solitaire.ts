import { Hono } from "hono";
import type { AuthEnv } from "../auth/session";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import type { SolitaireWinResponse } from "../shared/types";
import { backpack } from "./barns";

// Solitaire's wins, docs/ux/solitaire.md (SOLI-17 to SOLI-19), at /api/v1/me/solitaire. The game itself is on the phone.

const { winGold } = balance.solitaire;
/** The phone's names are UUIDs; no reason to keep anything longer. */
const MAX_ID = 64;

export function solitaireRoutes() {
  const routes = new Hono<AuthEnv>();

  // The server believes the phone about the win (the user's choice), and pays a repeated call nothing: both statements are one batch.
  routes.post("/wins", async (c) => {
    const gameId = (await c.req.json<{ gameId?: unknown } | null>().catch(() => null))?.gameId;
    if (typeof gameId !== "string" || !gameId || gameId.length > MAX_ID) return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    if (!(await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(farmId).first())) return apiError(c, 404, "not_found", "No character yet");
    const [paid] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select ?1, 'gold', ?3 where not exists (select 1 from solitaire_wins where farm_id = ?1 and game_id = ?2)
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, gameId, winGold),
      c.env.DB.prepare("insert into solitaire_wins (farm_id, game_id) values (?1, ?2) on conflict (farm_id) do update set game_id = excluded.game_id").bind(farmId, gameId),
    ]);
    if (!paid!.meta.changes) return apiError(c, 409, "game_over", "This game is over.");
    return c.json({ goldWon: winGold, items: await backpack(c, farmId) } satisfies SolitaireWinResponse);
  });

  return routes;
}
