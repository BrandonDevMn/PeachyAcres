import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { PLAY_ENERGY, PLAY_GOLD, WIN_GOLD, type HandState, dealHand, handPays, handTotal, playMove, spinSlots } from "../game/casino";
import type { RandomInt } from "../game/character";
import { inventoryView } from "../game/inventory";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { balance } from "../shared/balance";
import { goldFor, mostBales } from "../shared/hay-there";
import type { BlackjackHand, BlackjackPlayResponse, BlackjackResponse, Card, HayLandingResponse, HayStartResponse, SolitaireStartResponse, SolitaireWinResponse, SpinResponse } from "../shared/types";
import { statColumns } from "./energy-action";

// Lola Stakes's casino, docs/design/casino.md. Mounted at /api/v1/me/casino.
//
// A play's cost (its Peachies and energy) and its Peachies back are one D1 batch. The first statement takes
// the energy and writes this request's mark on the character, only if the energy and the Peachies are
// there; every later statement acts only if the mark is this request's. Two taps at once can never
// charge twice or pay twice.

export const NO_GOLD = "You need 2 Peachies to play.";
const HAY = balance.hayThere;
export const HAY_TIRED = `You need ${HAY.energy} energy to fly.`;
const SOLITAIRE = balance.casino;
export const SOLITAIRE_TIRED = `You need ${SOLITAIRE.solitaireEnergy} energy to play.`;
export const TOO_TIRED = `You need ${balance.casino.playEnergy} energy to play.`;

interface HandRow {
  id: string;
  farm_id: string;
  deck: string;
  player: string;
  dealer: string;
  status: HandState["status"];
  turn: number;
  mark: string | null;
}

async function backpack(c: Context<AuthEnv>, farmId: string) {
  const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?").bind(farmId).all<{ itemId: string; quantity: number }>();
  return inventoryView(results);
}

/** Why a play can't start, or null: the Peachies first, then the energy (rule 1). */
async function refusal(c: Context<AuthEnv>, farmId: string) {
  const row = await c.env.DB.prepare(
    "select energy, (select quantity from inventory where farm_id = ?1 and item_id = 'gold') as gold from characters where farm_id = ?1",
  )
    .bind(farmId)
    .first<{ energy: number; gold: number | null }>();
  if (!row) return apiError(c, 404, "not_found", "No character yet");
  if ((row.gold ?? 0) < PLAY_GOLD) return apiError(c, 409, "no_gold", NO_GOLD);
  if (row.energy < PLAY_ENERGY) return apiError(c, 409, "too_tired", TOO_TIRED);
  return null;
}

const MINE = "exists (select 1 from characters where farm_id = ?1 and casino_mark = ?2)";

/** The cost: the energy and the mark, only with both there. */
function charge(c: Context<AuthEnv>, farmId: string, mark: string) {
  return c.env.DB.prepare(
    `update characters set energy = energy - ${PLAY_ENERGY}, casino_mark = ?2
       where farm_id = ?1 and energy >= ${PLAY_ENERGY}
         and exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ${PLAY_GOLD})`,
  ).bind(farmId, mark);
}

/** Change the Peachies by `delta` (the bet and any win together), only for this request's play. */
function goldBy(c: Context<AuthEnv>, farmId: string, mark: string, delta: number) {
  if (delta > 0) {
    return [
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity) select ?1, 'gold', ?3 where ${MINE}
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, mark, delta),
    ];
  }
  const n = -delta;
  // Delete the last ones before subtracting (bugs.md: subtract-then-delete once took a whole stack).
  return [
    c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = 'gold' and quantity = ?3 and ${MINE}`).bind(farmId, mark, n),
    c.env.DB.prepare(`update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = 'gold' and quantity > ?3 and ${MINE}`).bind(farmId, mark, n),
  ];
}

const charged = async (c: Context<AuthEnv>, farmId: string, mark: string) =>
  (await c.env.DB.prepare("select casino_mark from characters where farm_id = ?").bind(farmId).first<{ casino_mark: string | null }>())?.casino_mark === mark;

async function statsOf(c: Context<AuthEnv>, farmId: string) {
  const row = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
  return toStats(statColumns(row!), c.get("realMonth"));
}

/** A hand as the player sees it: the dealer's second card hidden while it's open. */
function toHand(row: HandRow): BlackjackHand {
  const player = JSON.parse(row.player) as Card[];
  const dealer = JSON.parse(row.dealer) as Card[];
  const open = row.status === "active";
  return {
    id: row.id,
    turn: row.turn,
    status: row.status,
    player,
    dealer: open ? [dealer[0]!, null] : dealer,
    playerTotal: handTotal(player),
    dealerTotal: handTotal(open ? [dealer[0]!] : dealer),
    goldWon: handPays(row.status),
  };
}

const openHand = (c: Context<AuthEnv>, farmId: string) =>
  c.env.DB.prepare("select * from blackjack_hands where farm_id = ? and status = 'active'").bind(farmId).first<HandRow>();

/** docs/design/admin.md: a farm's open Blackjack hand (the dealer's card still hidden), for the admin panel. */
export async function handView(c: Context<AuthEnv>, farmId: string): Promise<BlackjackHand | null> {
  const row = await openHand(c, farmId);
  return row ? toHand(row) : null;
}

export function casinoRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  // Rule 3: a spin.
  routes.post("/spins", async (c) => {
    const farmId = c.get("farmId");
    const refused = await refusal(c, farmId);
    if (refused) return refused;
    const spin = spinSlots(randomInt);
    const mark = randomToken();
    await c.env.DB.batch([charge(c, farmId, mark), ...goldBy(c, farmId, mark, (spin.win ? WIN_GOLD : 0) - PLAY_GOLD)]);
    if (!(await charged(c, farmId, mark))) return (await refusal(c, farmId)) ?? apiError(c, 409, "too_tired", TOO_TIRED);
    const body: SpinResponse = {
      reels: spin.reels,
      win: spin.win,
      goldWon: spin.win ? WIN_GOLD : 0,
      items: await backpack(c, farmId),
      stats: await statsOf(c, farmId),
    };
    return c.json(body, 201);
  });

  // Rule 4: the open hand, if any.
  routes.get("/blackjack", async (c) => {
    const row = await openHand(c, c.get("farmId"));
    const body: BlackjackResponse = { hand: row ? toHand(row) : null };
    return c.json(body);
  });

  // Deal: the cost, the new hand, and (with 21 dealt) its result, in one batch.
  routes.post("/blackjack", async (c) => {
    const farmId = c.get("farmId");
    if (await openHand(c, farmId)) return apiError(c, 409, "hand_open", "Finish the hand you're playing first.");
    const refused = await refusal(c, farmId);
    if (refused) return refused;
    const hand = dealHand(randomInt);
    const id = crypto.randomUUID();
    const mark = randomToken();
    try {
      await c.env.DB.batch([
        charge(c, farmId, mark),
        c.env.DB.prepare(
          `insert into blackjack_hands (id, farm_id, deck, player, dealer, status, turn, mark, created_at)
             select ?3, ?1, ?4, ?5, ?6, ?7, 0, ?2, ?8 where ${MINE}`,
        ).bind(farmId, mark, id, JSON.stringify(hand.deck), JSON.stringify(hand.player), JSON.stringify(hand.dealer), hand.status, now()),
        ...goldBy(c, farmId, mark, handPays(hand.status) - PLAY_GOLD),
      ]);
    } catch {
      // The one-open-hand index: another deal got there first. The whole batch is undone.
      return apiError(c, 409, "hand_open", "Finish the hand you're playing first.");
    }
    if (!(await charged(c, farmId, mark))) return (await refusal(c, farmId)) ?? apiError(c, 409, "too_tired", TOO_TIRED);
    const row = await c.env.DB.prepare("select * from blackjack_hands where id = ?").bind(id).first<HandRow>();
    const body: BlackjackPlayResponse = { hand: toHand(row!), items: await backpack(c, farmId), stats: await statsOf(c, farmId) };
    return c.json(body, 201);
  });

  // Hit or Stand, on the turn the player saw. A win pays once: only the request whose mark moved the
  // hand on gets the Peachies.
  routes.post("/blackjack/moves", async (c) => {
    let input: { handId?: unknown; turn?: unknown; action?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const { handId, turn, action } = input;
    if (typeof handId !== "string" || !Number.isInteger(turn) || (action !== "hit" && action !== "stand")) {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const farmId = c.get("farmId");
    const row = await c.env.DB.prepare("select * from blackjack_hands where id = ? and farm_id = ?").bind(handId, farmId).first<HandRow>();
    if (!row) return apiError(c, 404, "not_found", "No such hand");
    if (row.status !== "active") return c.json({ error: { code: "hand_over", message: "This hand is over." }, hand: toHand(row) }, 409);
    if (turn !== row.turn) return c.json({ error: { code: "stale_turn", message: "The hand moved on." }, hand: toHand(row) }, 409);
    const next = playMove({ deck: JSON.parse(row.deck), player: JSON.parse(row.player), dealer: JSON.parse(row.dealer), status: row.status }, action);
    const mark = randomToken();
    const moved = "exists (select 1 from blackjack_hands where id = ?2 and mark = ?3)";
    const pays = handPays(next.status);
    await c.env.DB.batch([
      c.env.DB.prepare(
        "update blackjack_hands set deck = ?4, player = ?5, dealer = ?6, status = ?7, turn = turn + 1, mark = ?3 where id = ?2 and turn = ?8 and status = 'active'",
      ).bind(farmId, row.id, mark, JSON.stringify(next.deck), JSON.stringify(next.player), JSON.stringify(next.dealer), next.status, row.turn),
      ...(pays
        ? [
            c.env.DB.prepare(
              `insert into inventory (farm_id, item_id, quantity) select ?1, 'gold', ?4 where ${moved}
               on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
            ).bind(farmId, row.id, mark, pays),
          ]
        : []),
    ]);
    const after = (await c.env.DB.prepare("select * from blackjack_hands where id = ?").bind(row.id).first<HandRow>())!;
    if (after.mark !== mark) return c.json({ error: { code: "stale_turn", message: "The hand moved on." }, hand: toHand(after) }, 409);
    const body: BlackjackPlayResponse = { hand: toHand(after), items: await backpack(c, farmId) };
    return c.json(body);
  });

  // For older pages only (BE-7; docs/tech/backend.md, Gotchas): a new solitaire game takes the energy and replaces any unfinished one.
  routes.post("/solitaire", async (c) => {
    const farmId = c.get("farmId");
    const mark = randomToken();
    const gameId = crypto.randomUUID();
    await c.env.DB.batch([
      c.env.DB.prepare(`update characters set energy = energy - ${SOLITAIRE.solitaireEnergy}, casino_mark = ?2 where farm_id = ?1 and energy >= ${SOLITAIRE.solitaireEnergy}`).bind(farmId, mark),
      c.env.DB.prepare(
        `insert into solitaire_games (farm_id, id, created_at) select ?1, ?3, ?4 where ${MINE}
         on conflict (farm_id) do update set id = excluded.id, created_at = excluded.created_at`,
      ).bind(farmId, mark, gameId, now()),
    ]);
    const started = await c.env.DB.prepare("select 1 from solitaire_games where farm_id = ? and id = ?").bind(farmId, gameId).first();
    if (!started) {
      const someone = await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(farmId).first();
      return someone ? apiError(c, 409, "too_tired", SOLITAIRE_TIRED) : apiError(c, 404, "not_found", "No character yet");
    }
    const body: SolitaireStartResponse = { gameId, stats: await statsOf(c, farmId) };
    return c.json(body, 201);
  });

  // For older pages only: the phone says it's won. The server believes it (the user's choice: the moves would
  // use up the rate limit), but the game is there to be paid only once.
  routes.post("/solitaire/wins", async (c) => {
    const input = await c.req.json<{ gameId?: unknown } | null>().catch(() => null);
    const gameId = input?.gameId;
    if (typeof gameId !== "string") return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const [, ended] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select ?1, 'gold', ?3 where exists (select 1 from solitaire_games where farm_id = ?1 and id = ?2)
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, gameId, SOLITAIRE.solitaireWinGold),
      c.env.DB.prepare("delete from solitaire_games where farm_id = ?1 and id = ?2").bind(farmId, gameId),
    ]);
    if (!ended!.meta.changes) return apiError(c, 409, "game_over", "This game is over.");
    const body: SolitaireWinResponse = { goldWon: SOLITAIRE.solitaireWinGold, items: await backpack(c, farmId) };
    return c.json(body);
  });

  // docs/design/hay-there.md HAY-1: a new run takes the energy and replaces the last one.
  routes.post("/hay-there", async (c) => {
    const farmId = c.get("farmId");
    const mark = randomToken();
    const runId = crypto.randomUUID();
    await c.env.DB.batch([
      c.env.DB.prepare(`update characters set energy = energy - ${HAY.energy}, casino_mark = ?2 where farm_id = ?1 and energy >= ${HAY.energy}`).bind(farmId, mark),
      c.env.DB.prepare(
        `insert into hay_runs (farm_id, id, started_at) select ?1, ?3, ?4 where ${MINE}
         on conflict (farm_id) do update set id = excluded.id, started_at = excluded.started_at`,
      ).bind(farmId, mark, runId, now()),
    ]);
    const started = await c.env.DB.prepare("select 1 from hay_runs where farm_id = ? and id = ?").bind(farmId, runId).first();
    if (!started) {
      const someone = await c.env.DB.prepare("select 1 from characters where farm_id = ?").bind(farmId).first();
      return someone ? apiError(c, 409, "too_tired", HAY_TIRED) : apiError(c, 404, "not_found", "No character yet");
    }
    const body: HayStartResponse = { runId, stats: await statsOf(c, farmId) };
    return c.json(body, 201);
  });

  // HAY-5, HAY-7: the phone says how many bales it passed. The server believes it, as long as they
  // fit in the time since the run started, and pays each run once.
  routes.post("/hay-there/landings", async (c) => {
    const input = await c.req.json<{ runId?: unknown; bales?: unknown } | null>().catch(() => null);
    const { runId, bales } = input ?? {};
    if (typeof runId !== "string" || !Number.isSafeInteger(bales) || goldFor(bales as number) < 1) return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const run = await c.env.DB.prepare("select started_at from hay_runs where farm_id = ? and id = ?").bind(farmId, runId).first<{ started_at: number }>();
    if (!run) return apiError(c, 409, "game_over", "This run is over.");
    if ((bales as number) > mostBales(now() - run.started_at)) return apiError(c, 409, "too_many_bales", "That's more bales than there was time for.");
    const gold = goldFor(bales as number);
    const [, ended] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select ?1, 'gold', ?3 where exists (select 1 from hay_runs where farm_id = ?1 and id = ?2)
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, runId, gold),
      c.env.DB.prepare("delete from hay_runs where farm_id = ?1 and id = ?2").bind(farmId, runId),
    ]);
    if (!ended!.meta.changes) return apiError(c, 409, "game_over", "This run is over.");
    const body: HayLandingResponse = { goldWon: gold, items: await backpack(c, farmId) };
    return c.json(body);
  });

  return routes;
}
