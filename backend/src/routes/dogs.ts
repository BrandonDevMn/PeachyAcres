import { ranchingBonus, realMonthOf } from "../game/blessings";
import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import type { RandomInt } from "../game/character";
import { ADVENTURE_ENERGY, DOG_PRICE, adventureRoll, bedCost, dogName, firstEmptyBed, isCoat } from "../game/dogs";
import { inventoryView } from "../game/inventory";
import { FILL_ENERGY, FILL_FEED } from "../game/livestock";
import { levelOf } from "../game/skills";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { NAME_PROBLEM_TEXT, cleanName, nameProblem } from "../shared/names";
import type { Dog, DogCoat, DogsResponse } from "../shared/types";
import { statColumns } from "./energy-action";
import { breakIfSpent, hasUses, needTool, toolsAfter, wear } from "./tools";
import { progressAfter, totalXp, xpStatement } from "./skills";

// Cavaliers, docs/design/dogs.md, at /api/v1/me/dogs. Walter builds the beds, Daisy sells
// the dogs, the farm's Dogs page sends them on adventures. Like barns (routes/barns.ts), every
// change is one D1 batch whose later statements check a mark the first one wrote, so two taps at
// once never charge twice.

/** The user's words for refusals (DOGS.md). */
export const NO_BED = "Every bed is spoken for, sugar—ask Walter to make another!";
export const TOO_TIRED = "You need 5 energy to set off on a dog adventure.";
export const NO_PAIL = "You need a milk pail. Daisy has one for you in Peachyville.";
export const alreadyWent = (name: string) => `${name} has already had today’s adventure.`;

interface DogRow {
  id: string;
  bed: number;
  name: string;
  coat: DogCoat;
  adventure_day: number | null;
  fed_day: number | null;
  trough_full: number;
}

async function farmOf(c: Context<AuthEnv>, farmId: string) {
  const character = await c.env.DB.prepare("select * from characters where farm_id = ?").bind(farmId).first<Record<string, number>>();
  if (!character) return null;
  const { results } = await c.env.DB.prepare("select id, bed, name, coat, adventure_day, fed_day, trough_full from dogs where farm_id = ? order by bed").bind(farmId).all<DogRow>();
  return { character, beds: character.dog_beds!, today: character.day_count!, dogs: results };
}
type Farm = NonNullable<Awaited<ReturnType<typeof farmOf>>>;

const dogOf = (row: DogRow, today: number): Dog => ({
  id: row.id,
  name: row.name,
  coat: row.coat,
  wentToday: row.adventure_day === today,
  fed: row.fed_day === today,
  trough: row.trough_full ? 1 : 0,
});

function view(farm: Farm): DogsResponse {
  return {
    beds: Array.from({ length: farm.beds }, (_, i) => {
      const row = farm.dogs.find((d) => d.bed === i + 1);
      return { bed: i + 1, dog: row ? dogOf(row, farm.today) : null };
    }),
    nextCost: bedCost(farm.beds + 1),
  };
}

async function backpack(c: Context<AuthEnv>, farmId: string) {
  const { results } = await c.env.DB.prepare("select item_id as itemId, quantity from inventory where farm_id = ?").bind(farmId).all<{ itemId: string; quantity: number }>();
  return inventoryView(results);
}

async function body(c: Context<AuthEnv>): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await c.req.json();
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Take N of an item only if `when` (a condition on ?1 farm, ?2 mark) holds: the last ones first. */
function take(c: Context<AuthEnv>, farmId: string, mark: string, itemId: string, n: number, when: string) {
  return [
    c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?3 and quantity = ?4 and ${when}`).bind(farmId, mark, itemId, n),
    c.env.DB.prepare(`update inventory set quantity = quantity - ?4 where farm_id = ?1 and item_id = ?3 and quantity > ?4 and ${when}`).bind(farmId, mark, itemId, n),
  ];
}

const NAMES = { "oak-wood": "Oak Wood", gold: "Gold" } as const;

/** docs/design/admin.md: a farm's dog beds as the player sees them, for the admin panel (read-only). */
export async function dogsView(c: Context<AuthEnv>, farmId: string): Promise<DogsResponse | null> {
  const farm = await farmOf(c, farmId);
  return farm ? view(farm) : null;
}

export function dogRoutes(now: () => number, randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const farm = await farmOf(c, c.get("farmId"));
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    return c.json(view(farm));
  });

  // Rule 1: Walter builds the next bed. The count first (only with the wood and Gold there and the
  // count still one less), then each item, only if this request's mark is on the character.
  routes.post("/beds", async (c) => {
    const input = await body(c);
    const n = input?.bed;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return apiError(c, 400, "bad_request", "Bad bed");
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    if (n <= farm.beds) return apiError(c, 409, "already_have", `You already have Dog bed ${n}.`);
    if (n > farm.beds + 1) return apiError(c, 400, "bad_request", "Build the beds in order.");
    const cost = bedCost(n);
    const each = cost.gold;
    const mark = randomToken();
    const has = (item: string) => `exists (select 1 from inventory where farm_id = ?1 and item_id = '${item}' and quantity >= ?4)`;
    const built = "exists (select 1 from characters where farm_id = ?1 and dog_beds_mark = ?2)";
    const [added] = await c.env.DB.batch([
      c.env.DB.prepare(
        `update characters set dog_beds = ?3, dog_beds_mark = ?2 where farm_id = ?1 and dog_beds = ?3 - 1 and ${has("oak-wood")} and ${has("gold")}`,
      ).bind(farmId, mark, n, each),
      ...(["oak-wood", "gold"] as const).flatMap((item) => take(c, farmId, mark, item, each, built)),
    ]);
    if (!added!.meta.changes) {
      const again = (await farmOf(c, farmId))!;
      if (again.beds >= n) return apiError(c, 409, "already_have", `You already have Dog bed ${n}.`);
      const have = Object.fromEntries((await backpack(c, farmId)).map((i) => [i.itemId, i.quantity]));
      const missing = (["oak-wood", "gold"] as const).filter((id) => (have[id] ?? 0) < each).map((id) => `${each - (have[id] ?? 0)} more ${NAMES[id]}`);
      return apiError(c, 409, "not_enough", `You need ${missing.join(", ")}.`);
    }
    return c.json({ ...view((await farmOf(c, farmId))!), items: await backpack(c, farmId) }, 201);
  });

  // Rule 2: a Cavalier from Daisy into the first empty bed. The dog first (only with the Gold;
  // the one-per-bed index stops a second), then the Gold.
  routes.post("/", async (c) => {
    const input = await body(c);
    const coat = input?.coat ?? "blenheim";
    if (!isCoat(coat)) return apiError(c, 400, "bad_request", "No such coat");
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    const bed = firstEmptyBed(farm.beds, farm.dogs.map((d) => d.bed));
    if (bed === null) return apiError(c, 409, "no_bed", NO_BED);
    const id = crypto.randomUUID();
    const bought = "exists (select 1 from dogs where farm_id = ?1 and id = ?2)";
    let added;
    try {
      [added] = await c.env.DB.batch([
        c.env.DB.prepare(
          `insert into dogs (id, farm_id, bed, name, coat, created_at)
             select ?2, ?1, ?3, ?4, ?5, ?6 where exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?7)`,
        ).bind(farmId, id, bed, dogName(randomInt), coat, now(), DOG_PRICE),
        ...take(c, farmId, id, "gold", DOG_PRICE, bought),
      ]);
    } catch {
      return apiError(c, 409, "no_bed", NO_BED); // another purchase took that bed first
    }
    if (!added!.meta.changes) return apiError(c, 409, "not_enough_gold", `A Cavalier costs ${DOG_PRICE} Gold.`);
    const after = (await farmOf(c, farmId))!;
    const row = after.dogs.find((d) => d.id === id)!;
    return c.json({ ...view(after), items: await backpack(c, farmId), dog: { ...dogOf(row, after.today), bed: row.bed } }, 201);
  });

  // Rule 3: rename (docs/design/player.md's rules; names can repeat).
  routes.post("/names", async (c) => {
    const input = await body(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    if (typeof input.name !== "string") return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT.length);
    const name = cleanName(input.name);
    const problem = nameProblem(name);
    if (problem) return apiError(c, 400, "invalid_name", NAME_PROBLEM_TEXT[problem]);
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    const row = farm.dogs.find((d) => d.id === input.dogId);
    if (!row) return apiError(c, 404, "not_found", "No such dog");
    await c.env.DB.prepare("update dogs set name = ? where id = ? and farm_id = ?").bind(name, row.id, farmId).run();
    return c.json(view((await farmOf(c, farmId))!));
  });

  // DOG-9: fill one dog's trough, like a barn's (routes/barns.ts). The trough first (only if it's
  // empty, with the Feed and the energy there), then the Feed and the energy.
  routes.post("/troughs", async (c) => {
    const input = await body(c);
    if (!input) return apiError(c, 400, "bad_request", "Bad request");
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    const row = farm.dogs.find((d) => d.id === input.dogId);
    if (!row) return apiError(c, 404, "not_found", "No such dog");
    if (row.trough_full) return apiError(c, 409, "already_full", "The trough is already full.");
    const feed = (await backpack(c, farmId)).find((i) => i.itemId === "feed")?.quantity ?? 0;
    if (feed < FILL_FEED) return apiError(c, 409, "no_feed", "You need feed. Daisy sells it in Peachyville.");
    if (farm.character.energy! < FILL_ENERGY) return apiError(c, 409, "too_tired", "Too tired to fill the trough.");
    const mark = randomToken();
    const filled = "exists (select 1 from dogs where farm_id = ?1 and trough_mark = ?2)";
    const [done] = await c.env.DB.batch([
      c.env.DB.prepare(
        `update dogs set trough_full = 1, trough_mark = ?2 where farm_id = ?1 and id = ?3 and trough_full = 0
           and exists (select 1 from inventory where farm_id = ?1 and item_id = 'feed' and quantity >= ?4)
           and (select energy from characters where farm_id = ?1) >= ?5`,
      ).bind(farmId, mark, row.id, FILL_FEED, FILL_ENERGY),
      ...take(c, farmId, mark, "feed", FILL_FEED, filled),
      c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${filled}`).bind(farmId, mark, FILL_ENERGY),
    ]);
    if (!done!.meta.changes) return apiError(c, 409, "already_full", "The trough is already full.");
    const after = (await farmOf(c, farmId))!;
    return c.json({ ...view(after), stats: toStats(statColumns(after.character), c.get("realMonth")), items: await backpack(c, farmId) });
  });

  // Rule 4: one dog, or every dog that hasn't gone today. A send-all sends as many as energy and
  // the Milk pail cover. Per dog: mark it gone, then spend energy, grant XP, and
  // award any find only for a dog this request marked.
  routes.post("/adventures", async (c) => {
    const input = await body(c);
    const one = input?.dogId;
    if (!input || (one === undefined) === (input.all !== true)) return apiError(c, 400, "bad_request", "Name a dog, or send them all.");
    const farmId = c.get("farmId");
    const farm = await farmOf(c, farmId);
    if (!farm) return apiError(c, 404, "not_found", "No character yet");
    let targets: DogRow[];
    if (one !== undefined) {
      const row = farm.dogs.find((d) => d.id === one);
      if (!row) return apiError(c, 404, "not_found", "No such dog");
      if (row.adventure_day === farm.today) return apiError(c, 409, "already_went", alreadyWent(row.name));
      targets = [row];
    } else {
      targets = farm.dogs.filter((d) => d.adventure_day !== farm.today);
    }
    // DOG-8: dogs only set off with a Milk pail, any tier; a better one finds more often.
    const pail = await needTool(c, farmId, "milk-pail", "no_milk_pail", NO_PAIL);
    if (pail instanceof Response) return pail;
    if (targets.length && farm.character.energy! < ADVENTURE_ENERGY) return apiError(c, 409, "too_tired", TOO_TIRED);
    // DOG-5: as many as energy and the pail cover, bed 1 first.
    targets = targets.slice(0, Math.min(pail.usesLeft, Math.floor(farm.character.energy! / ADVENTURE_ENERGY)));

    const before = await totalXp(c, farmId, "ranching");
    const mark = randomToken();
    const rolls = targets.map((row) => ({ row, ...adventureRoll(randomInt, levelOf(before), ranchingBonus(realMonthOf(now())) + pail.bonus, row.fed_day === farm.today) }));
    const statements = rolls.flatMap(({ row, found }) => {
      const mine = "exists (select 1 from dogs where id = ?2 and farm_id = ?1 and adventure_mark = ?3)";
      return [
        c.env.DB.prepare(
          `update dogs set adventure_day = ?4, adventure_mark = ?3 where id = ?2 and farm_id = ?1 and (adventure_day is null or adventure_day < ?4)
             and (select energy from characters where farm_id = ?1) >= ?5 and ${hasUses(pail)}`,
        ).bind(farmId, row.id, mark, farm.today, ADVENTURE_ENERGY),
        wear(c, farmId, pail, 1, mine, row.id, mark),
        c.env.DB.prepare(`update characters set energy = energy - ?4 where farm_id = ?1 and ${mine}`).bind(farmId, row.id, mark, ADVENTURE_ENERGY),
        xpStatement(c, farmId, "ranching", "exists (select 1 from dogs where id = ?3 and farm_id = ?1 and adventure_mark = ?4)", row.id, mark),
        ...(found
          ? [
              c.env.DB.prepare(
                `insert into inventory (farm_id, item_id, quantity) select ?1, ?4, 1 where ${mine}
                 on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
              ).bind(farmId, row.id, mark, found),
            ]
          : []),
      ];
    });
    if (statements.length) await c.env.DB.batch([...statements, ...breakIfSpent(c, farmId, pail)]);
    const marked = new Set(
      (await c.env.DB.prepare("select id from dogs where farm_id = ? and adventure_mark = ?").bind(farmId, mark).all<{ id: string }>()).results.map((r) => r.id),
    );
    const adventures = rolls.filter(({ row }) => marked.has(row.id)).map(({ row, found }) => ({ dogId: row.id, found: found ? { itemId: found, quantity: 1 } : null }));
    if (one !== undefined && adventures.length === 0) return apiError(c, 409, "already_went", alreadyWent(targets[0]?.name ?? "That dog"));
    const progress = await progressAfter(c, farmId, "ranching", before);
    const after = (await farmOf(c, farmId))!;
    return c.json({
      ...view(after),
      stats: toStats(statColumns(after.character), c.get("realMonth")),
      items: await backpack(c, farmId),
      adventures,
      ...progress,
      ...(await toolsAfter(c, farmId, pail)),
    });
  });

  return routes;
}
