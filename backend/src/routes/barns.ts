import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { STALLS, barnCost, shortfall } from "../game/barns";
import type { RandomInt } from "../game/character";
import { inventoryView } from "../game/inventory";
import { COW_PRICE, FILL_ENERGY, FILL_FEED, MILK_ENERGY, cowName, firstOpenStall, milkRoll } from "../game/livestock";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { NAME_PROBLEM_TEXT, cleanName, nameProblem } from "../shared/names";
import type { BarnBuildResponse, BarnsResponse, Cow, CowPurchaseResponse, MilkingResponse, TroughFillResponse } from "../shared/types";
import { statColumns } from "./energy-action";

// Barns, docs/specs/045-carpenter-and-barns.md, and the animals in them, 048-livestock.md. Mounted
// at /api/v1/me/barns and /api/v1/me/cows. Walter builds barns; Daisy sells cows; the farm's Barns
// menu milks, feeds, names and moves them. Every change is one D1 batch whose later statements
// check a mark the first one wrote, so two taps at once never charge twice.

interface CowRow {
  id: string;
  barn: number;
  stall: number;
  name: string;
  fed_day: number | null;
  milked_day: number | null;
}

/** The character's barns, day and stats, and the cows and troughs. Null without a character. */
async function farmOf(c: Context<AuthEnv>, farmId: string) {
  const character = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
  if (!character) return null;
  const [cowRows, troughRows] = await Promise.all([
    c.env.DB.prepare("select id, barn, stall, name, fed_day, milked_day from cows where farm_id = ? order by barn, stall").bind(farmId).all<CowRow>(),
    c.env.DB.prepare("select barn, full from troughs where farm_id = ?").bind(farmId).all<{ barn: number; full: number }>(),
  ]);
  const today = character.day_count!;
  return { character, owned: character.barns!, today, cows: cowRows.results, troughs: troughRows.results };
}

const cowOf = (row: CowRow, today: number): Cow => ({ id: row.id, name: row.name, fed: row.fed_day === today, milkedToday: row.milked_day === today });

function view(farm: NonNullable<Awaited<ReturnType<typeof farmOf>>>): BarnsResponse {
  return {
    barns: Array.from({ length: farm.owned }, (_, i) => {
      const barn = i + 1;
      return {
        barn,
        stalls: Array.from({ length: STALLS }, (_, s) => {
          const row = farm.cows.find((cow) => cow.barn === barn && cow.stall === s + 1);
          return row ? cowOf(row, farm.today) : null;
        }),
        trough: farm.troughs.find((t) => t.barn === barn)?.full ? 1 : 0,
      };
    }),
    nextCost: barnCost(farm.owned + 1),
  };
}

async function backpack(c: Context<AuthEnv>, farmId: string) {
  const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?").bind(farmId).all<{ itemId: string; quantity: number }>();
  return inventoryView(results);
}

async function body<T>(c: Context<AuthEnv>): Promise<T | null> {
  try {
    return (await c.req.json()) as T;
  } catch {
    return null;
  }
}

const isBarn = (barn: unknown, owned: number): barn is number => typeof barn === "number" && Number.isInteger(barn) && barn >= 1 && barn <= owned;

/** Take N of an item, only if `when` (a condition on ?1 farm, ?2 mark) holds: delete the last ones, else subtract. */
function take(c: Context<AuthEnv>, farmId: string, mark: string, itemId: string, n: number, when: string) {
  return [
    c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?3 and quantity = ?4 and ${when}`).bind(farmId, mark, itemId, n),
    c.env.DB.prepare(`update inventory set quantity = quantity - ?4 where farm_id = ?1 and item_id = ?3 and quantity > ?4 and ${when}`).bind(farmId, mark, itemId, n),
  ];
}

const NAMES = { "oak-wood": "Oak Wood", stone: "Stone", gold: "Gold" } as const;

export function barnRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const farm = await farmOf(c, c.get("farmId"));
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    return c.json(view(farm));
  });

  // Spec 045 rule 2: build the next barn. The barn first, only if all three are there and the
  // count is still one less; then each item goes, only if this request's mark is on the character.
  routes.post("/", async (c) => {
    const input = await body<{ barn?: unknown }>(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    const barn = input.barn;
    if (typeof barn !== "number" || !Number.isInteger(barn) || barn < 1) return apiError(c, 400, "bad_request", "Bad barn");
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    if (barn <= farm.owned) return apiError(c, 409, "already_have", `You already have Barn ${barn}.`);
    if (barn > farm.owned + 1) return apiError(c, 400, "bad_request", "Build the barns in order.");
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
      ...(["oak-wood", "stone", "gold"] as const).flatMap((item) => take(c, farmId, mark, item, each, built)),
    ]);
    if (!added!.meta.changes) {
      const now = (await farmOf(c, farmId))!;
      if (now.owned >= barn) return apiError(c, 409, "already_have", `You already have Barn ${barn}.`);
      const have = Object.fromEntries((await backpack(c, farmId)).map((i) => [i.itemId, i.quantity]));
      const missing = shortfall(have, cost).map((s) => `${s.missing} more ${NAMES[s.itemId]}`);
      return apiError(c, 409, "not_enough", `You need ${missing.join(", ")}.`);
    }
    const out: BarnBuildResponse = { ...view((await farmOf(c, farmId))!), items: await backpack(c, farmId) };
    return c.json(out, 201);
  });

  // Spec 048: fill a barn's trough with 1 feed, for 1 energy. One full trough feeds every cow in the
  // barn for the night; sleeping empties it.
  routes.post("/troughs", async (c) => {
    const input = await body<{ barn?: unknown }>(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    if (!isBarn(input.barn, farm.owned)) return apiError(c, 404, "not_found", "No such barn");
    const barn = input.barn;
    if (farm.troughs.find((t) => t.barn === barn)?.full) return apiError(c, 409, "already_full", "The trough is already full.");
    const feed = (await backpack(c, farmId)).find((i) => i.itemId === "feed")?.quantity ?? 0;
    if (feed < FILL_FEED) return apiError(c, 409, "no_feed", "You need feed. Daisy sells it in Peachyville.");
    if (farm.character.energy! < FILL_ENERGY) return apiError(c, 409, "too_tired", "Too tired to fill the trough.");
    const mark = randomToken();
    const filled = "exists (select 1 from troughs where farm_id = ?1 and fill_mark = ?2)";
    const [done] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into troughs (farm_id, barn, full, fill_mark)
           select ?1, ?3, 1, ?2
            where exists (select 1 from inventory where farm_id = ?1 and item_id = 'feed' and quantity >= ?4)
              and (select energy from characters where farm_id = ?1) >= ?5
         on conflict (farm_id, barn) do update set full = 1, fill_mark = excluded.fill_mark where troughs.full = 0`,
      ).bind(farmId, mark, barn, FILL_FEED, FILL_ENERGY),
      ...take(c, farmId, mark, "feed", FILL_FEED, filled),
      c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${filled}`).bind(farmId, mark, FILL_ENERGY),
    ]);
    if (!done!.meta.changes) return apiError(c, 409, "already_full", "The trough is already full.");
    const now = (await farmOf(c, farmId))!;
    const out: TroughFillResponse = { ...view(now), stats: toStats(statColumns(now.character), c.get("realMonth")), items: await backpack(c, farmId) };
    return c.json(out);
  });

  return routes;
}

export function cowRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  // Buy a cow from Daisy: 250 Gold, into the first open stall. The cow first (only with the Gold
  // there; the one-per-stall index stops a second cow in that stall), then the Gold.
  routes.post("/", async (c) => {
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    if (farm.owned === 0) return apiError(c, 409, "no_barn", "Build a barn first. Walter McHammer builds them.");
    const stall = firstOpenStall(farm.owned, farm.cows);
    if (!stall) return apiError(c, 409, "barns_full", "Your barns are full.");
    const id = crypto.randomUUID();
    const name = cowName(randomInt);
    const bought = "exists (select 1 from cows where farm_id = ?1 and id = ?2)";
    let added;
    try {
      [added] = await c.env.DB.batch([
        c.env.DB.prepare(
          `insert into cows (id, farm_id, barn, stall, name, created_at)
             select ?2, ?1, ?3, ?4, ?5, ?6 where exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?7)`,
        ).bind(farmId, id, stall.barn, stall.stall, name, now(), COW_PRICE),
        ...take(c, farmId, id, "gold", COW_PRICE, bought),
      ]);
    } catch {
      // Another purchase took that stall first: answer for the barns as they are now.
      return apiError(c, 409, "barns_full", "That stall was just taken. Try again.");
    }
    if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", `A cow costs ${COW_PRICE} Gold.`);
    const after = (await farmOf(c, farmId))!;
    const row = after.cows.find((cow) => cow.id === id)!;
    const out: CowPurchaseResponse = { ...view(after), items: await backpack(c, farmId), cow: { ...cowOf(row, after.today), barn: row.barn, stall: row.stall } };
    return c.json(out, 201);
  });

  /** The player's own cow, or a refusal. */
  async function ownCow(c: Context<AuthEnv>, cowId: unknown) {
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    const cow = typeof cowId === "string" ? farm.cows.find((r) => r.id === cowId) : undefined;
    if (!cow) return apiError(c, 404, "not_found", "No such cow");
    return { farm, cow, farmId };
  }

  // Rename a cow: spec 047's rules; cow names can repeat.
  routes.post("/names", async (c) => {
    const input = await body<{ cowId?: unknown; name?: unknown }>(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    if (typeof input.name !== "string") return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT.length);
    const name = cleanName(input.name);
    const problem = nameProblem(name);
    if (problem) return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT[problem]);
    const found = await ownCow(c, input.cowId);
    if (found instanceof Response) return found;
    await c.env.DB.prepare("update cows set name = ? where id = ? and farm_id = ?").bind(name, found.cow.id, found.farmId).run();
    return c.json(view((await farmOf(c, found.farmId))!));
  });

  // Move a cow to the first open stall of another barn, free; its fed and milked state goes with it.
  routes.post("/moves", async (c) => {
    const input = await body<{ cowId?: unknown; barn?: unknown }>(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    const found = await ownCow(c, input.cowId);
    if (found instanceof Response) return found;
    if (!isBarn(input.barn, found.farm.owned)) return apiError(c, 404, "not_found", "No such barn");
    if (input.barn === found.cow.barn) return apiError(c, 400, "bad_request", "That cow is already in that barn.");
    const stall = firstOpenStall(found.farm.owned, found.farm.cows, input.barn);
    if (!stall) return apiError(c, 409, "barns_full", `Barn ${input.barn} is full.`);
    try {
      await c.env.DB.prepare("update cows set barn = ?, stall = ? where id = ? and farm_id = ?").bind(stall.barn, stall.stall, found.cow.id, found.farmId).run();
    } catch {
      return apiError(c, 409, "barns_full", `Barn ${input.barn} is full.`);
    }
    return c.json(view((await farmOf(c, found.farmId))!));
  });

  // Milk one cow, or every cow in a barn not milked today ("Milk all"), as far as energy goes. Each
  // cow: 1 energy, once a day, needs the Milk pail; a fed cow gives milk on a d100 of 51 or more.
  routes.post("/milkings", async (c) => {
    const input = await body<{ cowId?: unknown; barn?: unknown }>(c);
    if (!input || (input.cowId === undefined) === (input.barn === undefined)) return apiError(c, 400, "bad_request", "Name a cow or a barn.");
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    let targets: CowRow[];
    if (input.cowId !== undefined) {
      const cow = farm.cows.find((r) => r.id === input.cowId);
      if (!cow) return apiError(c, 404, "not_found", "No such cow");
      if (cow.milked_day === farm.today) return apiError(c, 409, "already_milked", `${cow.name} was already milked today.`);
      targets = [cow];
    } else {
      if (!isBarn(input.barn, farm.owned)) return apiError(c, 404, "not_found", "No such barn");
      targets = farm.cows.filter((r) => r.barn === input.barn && r.milked_day !== farm.today);
    }
    const pail = (await backpack(c, farmId)).some((i) => i.itemId === "milk-pail");
    if (!pail) return apiError(c, 409, "no_milk_pail", "You need a milk pail. Daisy has one for you in Peachyville.");
    if (targets.length && farm.character.energy! < MILK_ENERGY) return apiError(c, 409, "too_tired", "Too tired to milk.");
    targets = targets.slice(0, Math.floor(farm.character.energy! / MILK_ENERGY));

    const mark = randomToken();
    const rolls = targets.map((cow) => ({ cow, ...milkRoll(randomInt, cow.fed_day === farm.today) }));
    // Per cow: mark it milked if it wasn't and the energy is there; then the energy and any milk,
    // only for a cow this request marked.
    const statements = rolls.flatMap(({ cow, milk }) => {
      const mine = `exists (select 1 from cows where id = ?2 and farm_id = ?1 and milk_mark = ?3)`;
      return [
        c.env.DB.prepare(
          `update cows set milked_day = ?4, milk_mark = ?3 where id = ?2 and farm_id = ?1 and (milked_day is null or milked_day < ?4)
             and (select energy from characters where farm_id = ?1) >= ?5`,
        ).bind(farmId, cow.id, mark, farm.today, MILK_ENERGY),
        c.env.DB.prepare(`update characters set energy = energy - ?4 where farm_id = ?1 and ${mine}`).bind(farmId, cow.id, mark, MILK_ENERGY),
        ...(milk
          ? [
              c.env.DB.prepare(
                `insert into inventory (farm_id, item_id, quantity) select ?1, 'milk', 1 where ${mine}
                 on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
              ).bind(farmId, cow.id, mark),
            ]
          : []),
      ];
    });
    if (statements.length) await c.env.DB.batch(statements);
    const after = (await farmOf(c, farmId))!;
    // The cows this request milked are the ones carrying its mark.
    const marked = new Set(
      (await c.env.DB.prepare("select id from cows where farm_id = ? and milk_mark = ?").bind(farmId, mark).all<{ id: string }>()).results.map((r) => r.id),
    );
    const milked = rolls.filter(({ cow }) => marked.has(cow.id)).map(({ cow, milk }) => ({ cowId: cow.id, milk }));
    if (input.cowId !== undefined && milked.length === 0) return apiError(c, 409, "already_milked", "Already milked today.");
    const out: MilkingResponse = { ...view(after), stats: toStats(statColumns(after.character), c.get("realMonth")), items: await backpack(c, farmId), milked };
    return c.json(out);
  });

  return routes;
}
