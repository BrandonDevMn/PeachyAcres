import { nameFor } from "../shared/items";
import { peachies } from "../shared/money";
import { ranchingBonus, realMonthOf } from "../game/blessings";
import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { type BarnCost, STALLS, barnCost, coopCost, shortfall } from "../game/barns";
import type { RandomInt } from "../game/character";
import { inventoryView } from "../game/inventory";
import { CHICKEN_PRICE, COW_PRICE, FILL_ENERGY, FILL_FEED, chickenName, cowName, firstOpenStall, milkRoll } from "../game/livestock";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import type { ErrorCode } from "../shared/types";
import { NAME_PROBLEM_TEXT, cleanName, nameProblem } from "../shared/names";
import { statColumns } from "./energy-action";
import { breakIfSpent, hasUses, needTool, toolsAfter, wear } from "./tools";
import { progressAfter, totalXp, xpStatement } from "./skills";
import { levelOf, xpOf } from "../game/skills";

// Farm buildings and their animals: barns and cows (specs 045 and 048), coops and chickens (spec
// 050), one pattern described twice by KINDS below. Walter builds the buildings, Daisy sells the
// animals, the farm's menus feed, collect from, name and move them. Every change is one D1 batch
// whose later statements check a mark the first one wrote, so two taps at once never charge
// twice. Table and column names come only from KINDS, never from a request.

interface Kind {
  /** The answers' words: "barns" holds BarnView { barn, stalls, trough }. */
  plural: "barns" | "coops";
  single: "barn" | "coop";
  Single: "Barn" | "Coop";
  slots: "stalls" | "nests";
  slot: "stall" | "nest";
  /** The character's count and the build batch's mark. */
  countCol: "barns" | "coops";
  markCol: "barns_mark" | "coops_mark";
  /** What building N costs. */
  cost: (n: number) => BarnCost;
  animals: "cows" | "chickens";
  troughs: "troughs" | "coop_troughs";
  /** The animal: its answer key, its request field, its price and names. */
  animal: "cow" | "chicken";
  Animal: "Cow" | "Chicken";
  idField: "cowId" | "chickenId";
  price: number;
  name: (r: RandomInt) => string;
  /** Collecting: the product, the column and mark that say it's done today, and the words. */
  product: "milk" | "egg";
  doneCol: "milked_day" | "gathered_day";
  doneMark: "milk_mark" | "gather_mark";
  doneKey: "milkedToday" | "gatheredToday";
  resultKey: "milked" | "gathered";
  doneCode: ErrorCode;
  noneCode: ErrorCode;
  fullCode: ErrorCode;
  /** The words for refusals. */
  noBuilding: string;
  full: string;
  noPail: string;
  tired: string;
  already: (name: string) => string;
}

export const BARN: Kind = {
  plural: "barns",
  single: "barn",
  Single: "Barn",
  slots: "stalls",
  slot: "stall",
  countCol: "barns",
  markCol: "barns_mark",
  cost: barnCost,
  animals: "cows",
  troughs: "troughs",
  animal: "cow",
  Animal: "Cow",
  idField: "cowId",
  price: COW_PRICE,
  name: cowName,
  product: "milk",
  doneCol: "milked_day",
  doneMark: "milk_mark",
  doneKey: "milkedToday",
  resultKey: "milked",
  doneCode: "already_milked",
  noneCode: "no_barn",
  fullCode: "barns_full",
  noBuilding: "Build a barn first. Walter Wall builds them.",
  full: "Your barns are full.",
  noPail: "You need a milk pail. Daisy has one for you in Peachyville.",
  tired: "Too tired to milk.",
  already: (name) => `${name} was already milked today.`,
};

export const COOP: Kind = {
  plural: "coops",
  single: "coop",
  Single: "Coop",
  slots: "nests",
  slot: "nest",
  countCol: "coops",
  markCol: "coops_mark",
  cost: coopCost,
  animals: "chickens",
  troughs: "coop_troughs",
  animal: "chicken",
  Animal: "Chicken",
  idField: "chickenId",
  price: CHICKEN_PRICE,
  name: chickenName,
  product: "egg",
  doneCol: "gathered_day",
  doneMark: "gather_mark",
  doneKey: "gatheredToday",
  resultKey: "gathered",
  doneCode: "already_gathered",
  noneCode: "no_coop",
  fullCode: "coops_full",
  noBuilding: "Build a coop first. Walter Wall builds them.",
  full: "Your coops are full.",
  noPail: "You need the milk pail to gather eggs. Daisy has one for you in Peachyville.",
  tired: "Too tired to gather eggs.",
  already: (name) => `${name}'s eggs were already gathered today.`,
};

interface AnimalRow {
  id: string;
  /** The building and slot, whatever the kind calls them. */
  barn: number;
  stall: number;
  name: string;
  fed_day: number | null;
  done_day: number | null;
}

/** The character, the buildings of this kind, and the animals and troughs in them. Null without a character. */
async function farmOf(c: Context<AuthEnv>, farmId: string, k: Kind) {
  const character = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
  if (!character) return null;
  const [animalRows, troughRows] = await Promise.all([
    c.env.DB.prepare(
      `select id, ${k.single} as barn, ${k.slot} as stall, name, fed_day, ${k.doneCol} as done_day from ${k.animals} where farm_id = ? order by ${k.single}, ${k.slot}`,
    )
      .bind(farmId)
      .all<AnimalRow>(),
    c.env.DB.prepare(`select ${k.single} as barn, full from ${k.troughs} where farm_id = ?`).bind(farmId).all<{ barn: number; full: number }>(),
  ]);
  const today = character.day_count!;
  return { character, owned: character[k.countCol]!, today, animals: animalRows.results, troughs: troughRows.results };
}

type Farm = NonNullable<Awaited<ReturnType<typeof farmOf>>>;

const animalOf = (k: Kind, row: AnimalRow, today: number) => ({ id: row.id, name: row.name, fed: row.fed_day === today, [k.doneKey]: row.done_day === today });

function view(k: Kind, farm: Farm): Record<string, unknown> {
  return {
    [k.plural]: Array.from({ length: farm.owned }, (_, i) => {
      const n = i + 1;
      return {
        [k.single]: n,
        [k.slots]: Array.from({ length: STALLS }, (_, s) => {
          const row = farm.animals.find((a) => a.barn === n && a.stall === s + 1);
          return row ? animalOf(k, row, farm.today) : null;
        }),
        trough: farm.troughs.find((t) => t.barn === n)?.full ? 1 : 0,
      };
    }),
    nextCost: k.cost(farm.owned + 1),
  };
}

export async function backpack(c: Context<AuthEnv>, farmId: string) {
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

const isOwned = (n: unknown, owned: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= owned;

/** Take N of an item, only if `when` (a condition on ?1 farm, ?2 mark) holds: delete the last ones, else subtract. */
export function take(c: Context<AuthEnv>, farmId: string, mark: string, itemId: string, n: number, when: string) {
  return [
    c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?3 and quantity = ?4 and ${when}`).bind(farmId, mark, itemId, n),
    c.env.DB.prepare(`update inventory set quantity = quantity - ?4 where farm_id = ?1 and item_id = ?3 and quantity > ?4 and ${when}`).bind(farmId, mark, itemId, n),
  ];
}


/** docs/design/admin.md: a farm's buildings of this kind as the player sees them, for the admin panel (read-only). */
export async function buildingsView(c: Context<AuthEnv>, farmId: string, k: Kind): Promise<Record<string, unknown> | null> {
  const farm = await farmOf(c, farmId, k);
  return farm ? view(k, farm) : null;
}

/** GET, build and fill a trough: /api/v1/me/barns or /coops. */
export function buildingRoutes(k: Kind) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const farm = await farmOf(c, c.get("farmId"), k);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    return c.json(view(k, farm));
  });

  // Build the next one (docs/design/animals.md; docs/design/animals.md the same for coops, on their own count). The
  // building first, only if all three are there and the count is still one less; then each item
  // goes, only if this request's mark is on the character.
  routes.post("/", async (c) => {
    const input = await body<Record<string, unknown>>(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    const n = input[k.single];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return apiError(c, 400, "bad_request", `Bad ${k.single}`);
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId, k);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    if (n <= farm.owned) return apiError(c, 409, "already_have", `You already have ${k.Single} ${n}.`);
    if (n > farm.owned + 1) return apiError(c, 400, "bad_request", `Build the ${k.plural} in order.`);
    const cost = k.cost(n);
    const mark = randomToken();
    const has = (item: string) => `exists (select 1 from inventory where farm_id = ?1 and item_id = '${item}' and quantity >= ?4)`;
    const built = `exists (select 1 from characters where farm_id = ?1 and ${k.markCol} = ?2)`;
    const each = cost.gold; // the three amounts are the same
    const [added] = await c.env.DB.batch([
      c.env.DB.prepare(
        `update characters set ${k.countCol} = ?3, ${k.markCol} = ?2 where farm_id = ?1 and ${k.countCol} = ?3 - 1
           and ${has("wood-planks")} and ${has("stone")} and ${has("gold")}`,
      ).bind(farmId, mark, n, each),
      ...(["wood-planks", "stone", "gold"] as const).flatMap((item) => take(c, farmId, mark, item, each, built)),
    ]);
    if (!added!.meta.changes) {
      const now = (await farmOf(c, farmId, k))!;
      if (now.owned >= n) return apiError(c, 409, "already_have", `You already have ${k.Single} ${n}.`);
      const have = Object.fromEntries((await backpack(c, farmId)).map((i) => [i.itemId, i.quantity]));
      const missing = shortfall(have, cost).map((s) => `${s.missing} more ${nameFor(s.itemId, s.missing)}`);
      return apiError(c, 409, "not_enough", `You need ${missing.join(", ")}.`);
    }
    return c.json({ ...view(k, (await farmOf(c, farmId, k))!), items: await backpack(c, farmId) }, 201);
  });

  // Fill a trough with feed, for energy (docs/design/animals.md). One full trough feeds every animal in the
  // building for the night; sleeping empties it.
  routes.post("/troughs", async (c) => {
    const input = await body<Record<string, unknown>>(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId, k);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    const n = input[k.single];
    if (!isOwned(n, farm.owned)) return apiError(c, 404, "not_found", `No such ${k.single}`);
    if (farm.troughs.find((t) => t.barn === n)?.full) return apiError(c, 409, "already_full", "The trough is already full.");
    const feed = (await backpack(c, farmId)).find((i) => i.itemId === "feed")?.quantity ?? 0;
    if (feed < FILL_FEED) return apiError(c, 409, "no_feed", "You need feed. Daisy sells it in Peachyville.");
    if (farm.character.energy! < FILL_ENERGY) return apiError(c, 409, "too_tired", "Too tired to fill the trough.");
    const mark = randomToken();
    const filled = `exists (select 1 from ${k.troughs} where farm_id = ?1 and fill_mark = ?2)`;
    const [done] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into ${k.troughs} (farm_id, ${k.single}, full, fill_mark)
           select ?1, ?3, 1, ?2
            where exists (select 1 from inventory where farm_id = ?1 and item_id = 'feed' and quantity >= ?4)
              and (select energy from characters where farm_id = ?1) >= ?5
         on conflict (farm_id, ${k.single}) do update set full = 1, fill_mark = excluded.fill_mark where ${k.troughs}.full = 0`,
      ).bind(farmId, mark, n, FILL_FEED, FILL_ENERGY),
      ...take(c, farmId, mark, "feed", FILL_FEED, filled),
      c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${filled}`).bind(farmId, mark, FILL_ENERGY),
    ]);
    if (!done!.meta.changes) return apiError(c, 409, "already_full", "The trough is already full.");
    const now = (await farmOf(c, farmId, k))!;
    return c.json({ ...view(k, now), stats: toStats(statColumns(now.character), c.get("realMonth")), items: await backpack(c, farmId) });
  });

  return routes;
}

/** Buy, name, move and collect from animals: /api/v1/me/cows or /chickens. */
export function animalRoutes(k: Kind, collectPath: "milkings" | "gatherings", now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  // Buy one from Daisy into the first open slot. The animal first (only with the Peachies there; the
  // one-per-slot index stops a second in that slot), then the Peachies.
  routes.post("/", async (c) => {
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId, k);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    if (farm.owned === 0) return apiError(c, 409, k.noneCode, k.noBuilding);
    const spot = firstOpenStall(farm.owned, farm.animals);
    if (!spot) return apiError(c, 409, k.fullCode, k.full);
    const id = crypto.randomUUID();
    const name = k.name(randomInt);
    const bought = `exists (select 1 from ${k.animals} where farm_id = ?1 and id = ?2)`;
    let added;
    try {
      [added] = await c.env.DB.batch([
        c.env.DB.prepare(
          `insert into ${k.animals} (id, farm_id, ${k.single}, ${k.slot}, name, created_at)
             select ?2, ?1, ?3, ?4, ?5, ?6 where exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?7)`,
        ).bind(farmId, id, spot.barn, spot.stall, name, now(), k.price),
        ...take(c, farmId, id, "gold", k.price, bought),
      ]);
    } catch {
      // Another purchase took that slot first.
      return apiError(c, 409, k.fullCode, `That ${k.slot} was just taken. Try again.`);
    }
    if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", `A ${k.animal} costs ${peachies(k.price)}.`);
    const after = (await farmOf(c, farmId, k))!;
    const row = after.animals.find((a) => a.id === id)!;
    return c.json(
      { ...view(k, after), items: await backpack(c, farmId), [k.animal]: { ...animalOf(k, row, after.today), [k.single]: row.barn, [k.slot]: row.stall } },
      201,
    );
  });

  /** The player's own animal, or a refusal. */
  async function own(c: Context<AuthEnv>, id: unknown) {
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId, k);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    const row = typeof id === "string" ? farm.animals.find((a) => a.id === id) : undefined;
    if (!row) return apiError(c, 404, "not_found", `No such ${k.animal}`);
    return { farm, row, farmId };
  }

  // Rename: docs/design/player.md's rules; names can repeat.
  routes.post("/names", async (c) => {
    const input = await body<Record<string, unknown>>(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    if (typeof input.name !== "string") return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT.length);
    const name = cleanName(input.name);
    const problem = nameProblem(name);
    if (problem) return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT[problem]);
    const found = await own(c, input[k.idField]);
    if (found instanceof Response) return found;
    await c.env.DB.prepare(`update ${k.animals} set name = ? where id = ? and farm_id = ?`).bind(name, found.row.id, found.farmId).run();
    return c.json(view(k, (await farmOf(c, found.farmId, k))!));
  });

  // Move to the first open slot of another building of this kind, free; fed and collected stay.
  routes.post("/moves", async (c) => {
    const input = await body<Record<string, unknown>>(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    const found = await own(c, input[k.idField]);
    if (found instanceof Response) return found;
    const to = input[k.single];
    if (!isOwned(to, found.farm.owned)) return apiError(c, 404, "not_found", `No such ${k.single}`);
    if (to === found.row.barn) return apiError(c, 400, "bad_request", `That ${k.animal} is already in that ${k.single}.`);
    const spot = firstOpenStall(found.farm.owned, found.farm.animals, to);
    if (!spot) return apiError(c, 409, k.fullCode, `${k.Single} ${to} is full.`);
    try {
      await c.env.DB.prepare(`update ${k.animals} set ${k.single} = ?, ${k.slot} = ? where id = ? and farm_id = ?`).bind(spot.barn, spot.stall, found.row.id, found.farmId).run();
    } catch {
      return apiError(c, 409, k.fullCode, `${k.Single} ${to} is full.`);
    }
    return c.json(view(k, (await farmOf(c, found.farmId, k))!));
  });

  // Collect from one animal, or from every one in a building not done today, as far as energy goes.
  // Each: the pail's energy (SKILL-16), once a day, needs the Milk pail; a fed one gives its product on a d100 at the Ranching chance.
  routes.post(`/${collectPath}`, async (c) => {
    const input = await body<Record<string, unknown>>(c);
    const one = input?.[k.idField];
    const all = input?.[k.single];
    if (!input || (one === undefined) === (all === undefined)) return apiError(c, 400, "bad_request", `Name a ${k.animal} or a ${k.single}.`);
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId, k);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    let targets: AnimalRow[];
    if (one !== undefined) {
      const row = farm.animals.find((a) => a.id === one);
      if (!row) return apiError(c, 404, "not_found", `No such ${k.animal}`);
      if (row.done_day === farm.today) return apiError(c, 409, k.doneCode, k.already(row.name));
      targets = [row];
    } else {
      if (!isOwned(all, farm.owned)) return apiError(c, 404, "not_found", `No such ${k.single}`);
      targets = farm.animals.filter((a) => a.barn === all && a.done_day !== farm.today);
    }
    const pail = await needTool(c, farmId, "milk-pail", "no_milk_pail", k.noPail);
    if (pail instanceof Response) return pail;
    if (targets.length && farm.character.energy! < pail.energyPerGo) return apiError(c, 409, "too_tired", k.tired);
    targets = targets.slice(0, Math.min(pail.usesLeft, Math.floor(farm.character.energy! / pail.energyPerGo))); // SKILL-14

    const mark = randomToken();
    // docs/design/skills.md: Ranching raises the chance; XP for each animal this request collects from.
    const before = await totalXp(c, farmId, "ranching");
    const rolls = targets.map((row) => ({ row, ...milkRoll(randomInt, row.fed_day === farm.today, levelOf(before), ranchingBonus(realMonthOf(now())) + pail.bonus) }));
    // Per animal: mark it done if it wasn't and the energy is there; then the energy and any
    // product, only for one this request marked.
    const statements = rolls.flatMap(({ row, milk }) => {
      const mine = `exists (select 1 from ${k.animals} where id = ?2 and farm_id = ?1 and ${k.doneMark} = ?3)`;
      return [
        c.env.DB.prepare(
          `update ${k.animals} set ${k.doneCol} = ?4, ${k.doneMark} = ?3 where id = ?2 and farm_id = ?1 and (${k.doneCol} is null or ${k.doneCol} < ?4)
             and (select energy from characters where farm_id = ?1) >= ?5 and ${hasUses(pail)}`,
        ).bind(farmId, row.id, mark, farm.today, pail.energyPerGo),
        wear(c, farmId, pail, 1, mine, row.id, mark),
        c.env.DB.prepare(`update characters set energy = energy - ?4 where farm_id = ?1 and ${mine}`).bind(farmId, row.id, mark, pail.energyPerGo),
        xpStatement(c, farmId, "ranching", xpOf(pail), `exists (select 1 from ${k.animals} where id = ?3 and farm_id = ?1 and ${k.doneMark} = ?4)`, row.id, mark),
        ...(milk
          ? [
              c.env.DB.prepare(
                `insert into inventory (farm_id, item_id, quantity) select ?1, '${k.product}', 1 where ${mine}
                 on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
              ).bind(farmId, row.id, mark),
            ]
          : []),
      ];
    });
    if (statements.length) await c.env.DB.batch([...statements, ...breakIfSpent(c, farmId, pail)]);
    const after = (await farmOf(c, farmId, k))!;
    // The animals this request collected from are the ones carrying its mark.
    const marked = new Set(
      (await c.env.DB.prepare(`select id from ${k.animals} where farm_id = ? and ${k.doneMark} = ?`).bind(farmId, mark).all<{ id: string }>()).results.map((r) => r.id),
    );
    const done = rolls.filter(({ row }) => marked.has(row.id)).map(({ row, milk }) => ({ [k.idField]: row.id, [k.product]: milk }));
    if (one !== undefined && done.length === 0) return apiError(c, 409, k.doneCode, k.already(targets[0]?.name ?? `That ${k.animal}`));
    return c.json({
      ...view(k, after),
      stats: toStats(statColumns(after.character), c.get("realMonth")),
      items: await backpack(c, farmId),
      [k.resultKey]: done,
      ...(await progressAfter(c, farmId, "ranching", before)),
      ...(await toolsAfter(c, farmId, pail)),
    });
  });

  return routes;
}

/** Barns (docs/design/animals.md). */
export const barnRoutes = () => buildingRoutes(BARN);
/** Cows (docs/design/animals.md). */
export const cowRoutes = (now: () => number, randomInt: RandomInt) => animalRoutes(BARN, "milkings", now, randomInt);
