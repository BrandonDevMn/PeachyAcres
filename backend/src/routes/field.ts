import { and, eq } from "drizzle-orm";
import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { getDb } from "../db/client";
import { characters, fieldSlots, inventory, plotSlots } from "../db/schema";
import { dateOf } from "../game/calendar";
import { plantedWateredDays } from "../game/blessings";
import { WATER_ENERGY, fieldView, hasWithered, isPlot, isSlot, needsWater, plantRefusal, plotCounts, plotPrice, storedSlot, waterAllPlan } from "../game/farming";
import { inventoryView } from "../game/inventory";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { cropFor } from "../shared/crops";
import { ITEMS } from "../shared/items";
import type { FieldResponse, HarvestResponse, PlantingResponse, PlotPurchaseResponse, PlotsResponse, WateringResponse } from "../shared/types";
import { progressAfter, levelNow, totalXp, xpStatement } from "./skills";
import { harvestRoll } from "../game/farming";
import type { RandomInt } from "../game/character";

// The field, docs/design/farming.md. Mounted under /api/v1/me/field, behind the session check.
// Every change is one D1 batch (one transaction). Statements that depend on an earlier one in the
// same batch check a "mark": a random id this request wrote into the rows it changed.

const MESSAGES = {
  out_of_season: "The ground is frozen. Nothing grows in Winter.",
  slot_taken: "Something is already growing there.",
  no_watering_can: "You need a watering can. Petunia has one for you in Peachyville.",
  already_watered: "Already watered today.",
  too_tired: "Too tired to water.",
  not_ripe: "Not ripe yet.",
} as const;

/** "You need Strawberry seeds. ...", named after the seed item. */
const noSeedMessage = (seed: string) => `You need ${ITEMS.find((i) => i.id === seed)!.name}. Petunia sells them in Peachyville.`;

async function backpack(c: Context<AuthEnv>, farmId: string) {
  const rows = await getDb(c.env.DB)
    .select({ itemId: inventory.itemId, quantity: inventory.quantity })
    .from(inventory)
    .where(eq(inventory.farmId, farmId));
  return inventoryView(rows);
}

/** The character's day and month, and one plot with withered crops cleared (rule 6, every plot). */
async function loadField(c: Context<AuthEnv>, farmId: string, plot = 1) {
  const db = getDb(c.env.DB);
  const character = await db.query.characters.findFirst({ where: eq(characters.farmId, farmId) });
  if (!character) return null;
  const today = character.dayCount;
  const month = dateOf(today).month;
  // docs/design/farming.md: plot 1 in field_slots, plots 2 and up in plot_slots; slots numbered across plots.
  const rows = [
    ...(await db.select().from(fieldSlots).where(eq(fieldSlots.farmId, farmId))),
    ...(await db.select().from(plotSlots).where(eq(plotSlots.farmId, farmId))),
  ];
  const withered = rows.filter((r) => hasWithered(r, today, month));
  // Rule 6 is worked out when the field is read: a withered crop's row goes.
  for (const r of withered) {
    const table = r.slot > 10 ? plotSlots : fieldSlots;
    await db.delete(table).where(and(eq(table.farmId, farmId), eq(table.slot, r.slot), eq(table.crop, r.crop)));
  }
  const kept = rows.filter((r) => !withered.includes(r));
  return { character, today, month, rows: kept, plot, view: fieldView(kept, today, month, plot) };
}

async function hasItem(c: Context<AuthEnv>, farmId: string, itemId: string) {
  const row = await getDb(c.env.DB).query.inventory.findFirst({
    where: and(eq(inventory.farmId, farmId), eq(inventory.itemId, itemId)),
  });
  return !!row && row.quantity >= 1;
}

async function slotFrom(c: Context<AuthEnv>): Promise<{ slot?: unknown; plot?: unknown } | null> {
  try {
    return (await c.req.json()) as { slot?: unknown; plot?: unknown };
  } catch {
    return null;
  }
}

/** docs/design/farming.md: the table a plot's slots live in. */
const tableOf = (plot: number) => (plot === 1 ? "field_slots" : "plot_slots");

/** docs/design/farming.md: the plot asked for, 1 if none; "bad" if it isn't a whole number from 1. */
function plotAsked(plot: unknown): number | "bad" {
  if (plot === undefined) return 1;
  return typeof plot === "number" && Number.isInteger(plot) && plot >= 1 ? plot : "bad";
}

/** Loads the plot asked for: the field, or the refusal (400 bad, 404 not owned or no character). */
async function plotField(c: Context<AuthEnv>, farmId: string, asked: unknown) {
  const plot = plotAsked(asked);
  if (plot === "bad") return apiError(c, 400, "bad_request", "Bad plot");
  const field = await loadField(c, farmId, plot);
  if (!field) return apiError(c, 404, "not_found", "No character yet");
  if (!isPlot(plot, field.character.plots)) return apiError(c, 404, "not_found", "No such plot");
  return field;
}

export function fieldRoutes(randomInt: RandomInt) {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const query = c.req.query("plot");
    const field = await plotField(c, c.get("farmId"), query === undefined ? undefined : /^[0-9]{1,6}$/.test(query) ? Number(query) : NaN);
    if (field instanceof Response) return field;
    const body: FieldResponse = { slots: field.view, plot: field.plot };
    return c.json(body);
  });

  // Rule 2: plant this season's crop in an empty slot, using one seed.
  routes.post("/plantings", async (c) => {
    const input = await slotFrom(c);
    if (!input || !isSlot(input.slot)) return apiError(c, 400, "bad_request", "Bad slot");
    const farmId = c.get("farmId");
    const field = await plotField(c, farmId, input.plot);
    if (field instanceof Response) return field;
    const local = input.slot;
    const slot = storedSlot(field.plot, local);
    const crop = cropFor(field.month);
    const refusal = plantRefusal({
      month: field.month,
      slotTaken: field.view[local - 1]!.crop !== null,
      hasSeed: !!crop && (await hasItem(c, farmId, crop.seed)),
    });
    if (refusal === "no_seed") return apiError(c, 409, refusal, noSeedMessage(crop!.seed));
    if (refusal) return apiError(c, 409, refusal, MESSAGES[refusal]);

    const mark = randomToken();
    const T = tableOf(field.plot);
    const planted = `select 1 from ${T} where farm_id = ?1 and slot = ?2 and plant_mark = ?3`;
    await c.env.DB.batch([
      // Plant only if the slot is empty and there is a seed (both read before anything changes).
      c.env.DB.prepare(
        `insert into ${T} (farm_id, slot, crop, planted_day, watered_days, last_watered_day, plant_mark)
           select ?1, ?2, ?4, ?5, ?7, null, ?3
           where exists (select 1 from inventory where farm_id = ?1 and item_id = ?6 and quantity >= 1)
         on conflict (farm_id, slot) do nothing`,
      ).bind(farmId, slot, mark, crop!.id, field.today, crop!.seed, plantedWateredDays(c.get("realMonth"))),
      // Then use the seed, only if this request planted (the last seed's row is deleted).
      c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?4 and quantity = 1 and exists (${planted})`).bind(
        farmId,
        slot,
        mark,
        crop!.seed,
      ),
      c.env.DB.prepare(
        `update inventory set quantity = quantity - 1 where farm_id = ?1 and item_id = ?4 and quantity > 1 and exists (${planted})`,
      ).bind(farmId, slot, mark, crop!.seed),
    ]);
    const after = (await loadField(c, farmId, field.plot))!;
    if (after.rows.find((r) => r.slot === slot)?.plantMark !== mark) {
      // Something changed between the check and now: say what is true now.
      return (await hasItem(c, farmId, crop!.seed))
        ? apiError(c, 409, "slot_taken", MESSAGES.slot_taken)
        : apiError(c, 409, "no_seed", noSeedMessage(crop!.seed));
    }
    const body: PlantingResponse = { slots: after.view, plot: field.plot, items: await backpack(c, farmId) };
    return c.json(body);
  });

  // Rule 3: water one slot, or all that need it as far as energy goes, 1 energy each.
  routes.post("/waterings", async (c) => {
    const input = await slotFrom(c);
    if (!input || (input.slot !== undefined && !isSlot(input.slot))) return apiError(c, 400, "bad_request", "Bad slot");
    const farmId = c.get("farmId");
    const field = await plotField(c, farmId, input.plot);
    if (field instanceof Response) return field;
    if (!(await hasItem(c, farmId, "watering-can"))) return apiError(c, 409, "no_watering_can", MESSAGES.no_watering_can);
    const energy = field.character.energy;
    let slots: number[];
    if (input.slot === undefined) {
      if (energy < WATER_ENERGY && field.view.some(needsWater)) return apiError(c, 409, "too_tired", MESSAGES.too_tired);
      slots = waterAllPlan(field.view, energy).map((local) => storedSlot(field.plot, local));
    } else {
      const target = field.view[(input.slot as number) - 1]!;
      if (!needsWater(target)) return apiError(c, 409, "already_watered", MESSAGES.already_watered);
      if (energy < WATER_ENERGY) return apiError(c, 409, "too_tired", MESSAGES.too_tired);
      slots = [storedSlot(field.plot, target.slot)];
    }

    const mark = randomToken();
    const T = tableOf(field.plot);
    const before = await totalXp(c, farmId, "farming"); // docs/design/skills.md
    // Per slot: water it if it still needs it and the energy is there, then take the energy only
    // if this request watered it. Two waterings at once never count a day or take energy twice.
    const statements = slots.flatMap((slot) => [
      c.env.DB.prepare(
        `update ${T} set watered_days = watered_days + 1, last_watered_day = ?3, water_mark = ?4
           where farm_id = ?1 and slot = ?2 and (last_watered_day is null or last_watered_day < ?3) and watered_days < 10
             and (select energy from characters where farm_id = ?1) >= ?5`,
      ).bind(farmId, slot, field.today, mark, WATER_ENERGY),
      c.env.DB.prepare(
        `update characters set energy = energy - ?4 where farm_id = ?1
           and exists (select 1 from ${T} where farm_id = ?1 and slot = ?2 and water_mark = ?3)`,
      ).bind(farmId, slot, `${mark}`, WATER_ENERGY),
      // docs/design/skills.md: 1 Farming XP per slot this request watered.
      xpStatement(c, farmId, "farming", `exists (select 1 from ${T} where farm_id = ?1 and slot = ?3 and water_mark = ?4)`, slot, mark),
    ]);
    // Marks are per request, so later slots' energy checks see the earlier slots' energy taken.
    if (statements.length) await c.env.DB.batch(statements);
    const after = (await loadField(c, farmId, field.plot))!;
    const watered = after.rows.filter((r) => r.waterMark === mark).length;
    if (input.slot !== undefined && watered === 0) {
      return after.character.energy < WATER_ENERGY
        ? apiError(c, 409, "too_tired", MESSAGES.too_tired)
        : apiError(c, 409, "already_watered", MESSAGES.already_watered);
    }
    const body: WateringResponse = {
      slots: after.view,
      plot: field.plot,
      stats: toStats(after.character, c.get("realMonth")),
      watered,
      ...(await progressAfter(c, farmId, "farming", before)),
    };
    return c.json(body);
  });

  // Rule 5: harvest a ripe slot: 1 crop into the backpack, the slot empties.
  routes.post("/harvests", async (c) => {
    const input = await slotFrom(c);
    if (!input || !isSlot(input.slot)) return apiError(c, 400, "bad_request", "Bad slot");
    const farmId = c.get("farmId");
    const field = await plotField(c, farmId, input.plot);
    if (field instanceof Response) return field;
    const view = field.view[input.slot - 1]!;
    const slot = storedSlot(field.plot, input.slot);
    if (!view.ripe || !view.crop) return apiError(c, 409, "not_ripe", MESSAGES.not_ripe);

    // docs/design/skills.md: the Farming roll can make it an abundant harvest (2 crops on its d3 of 3).
    const { d3, crops } = harvestRoll(randomInt, await levelNow(c, farmId, "farming"));
    // Both statements carry the same "ripe" condition, read before anything changes.
    const ripe = `farm_id = ?1 and slot = ?2 and watered_days >= 10 and last_watered_day < ?3`;
    const T = tableOf(field.plot);
    const [added] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select farm_id, crop, ?4 from ${T} where ${ripe}
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, slot, field.today, crops),
      c.env.DB.prepare(`delete from ${T} where ${ripe}`).bind(farmId, slot, field.today),
    ]);
    if (!added!.meta.changes) return apiError(c, 409, "not_ripe", MESSAGES.not_ripe);
    const after = (await loadField(c, farmId, field.plot))!;
    const body: HarvestResponse = {
      slots: after.view,
      plot: field.plot,
      items: await backpack(c, farmId),
      harvested: { itemId: view.crop, quantity: crops },
      abundant: d3 !== null,
    };
    return c.json(body);
  });

  return routes;
}

// Plots, docs/design/farming.md. Mounted at /api/v1/me/plots.

async function plotsView(c: Context<AuthEnv>, farmId: string): Promise<PlotsResponse | null> {
  const field = await loadField(c, farmId);
  if (!field) return null;
  const owned = field.character.plots;
  const plots = Array.from({ length: owned }, (_, i) => ({ plot: i + 1, ...plotCounts(fieldView(field.rows, field.today, field.month, i + 1)) }));
  return { plots, nextPrice: plotPrice(owned + 1) };
}

export function plotRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const view = await plotsView(c, c.get("farmId"));
    if (!view) return apiError(c, 404, "not_found", "No character yet");
    return c.json(view);
  });

  // Rule 2: buy the next plot. The request names it, so a repeated tap can't buy two. The plot
  // and the Gold go in one batch: the plot first (only with the Gold there and the count still
  // one less), then the Gold, only if this request's mark is on the character.
  routes.post("/", async (c) => {
    let input: { plot?: unknown };
    try {
      input = await c.req.json();
    } catch {
      return apiError(c, 400, "bad_request", "Bad request");
    }
    const plot = input.plot;
    if (typeof plot !== "number" || !Number.isInteger(plot) || plot < 2) return apiError(c, 400, "bad_request", "Bad plot");
    const farmId = c.get("farmId");
    const character = await getDb(c.env.DB).query.characters.findFirst({ where: eq(characters.farmId, farmId) });
    if (!character) return apiError(c, 404, "not_found", "No character yet");
    if (plot <= character.plots) return apiError(c, 409, "already_have", `You already have Plot ${plot}.`);
    if (plot > character.plots + 1) return apiError(c, 400, "bad_request", "Buy the plots in order.");
    const price = plotPrice(plot);
    const mark = randomToken();
    const bought = "exists (select 1 from characters where farm_id = ?1 and plots_mark = ?2)";
    const [added] = await c.env.DB.batch([
      c.env.DB.prepare(
        `update characters set plots = ?3, plots_mark = ?2 where farm_id = ?1 and plots = ?3 - 1
           and exists (select 1 from inventory where farm_id = ?1 and item_id = 'gold' and quantity >= ?4)`,
      ).bind(farmId, mark, plot, price),
      // The last Gold's row is deleted before subtracting (the inventory never holds a 0).
      c.env.DB.prepare(`delete from inventory where farm_id = ?1 and item_id = 'gold' and quantity = ?3 and ${bought}`).bind(farmId, mark, price),
      c.env.DB.prepare(`update inventory set quantity = quantity - ?3 where farm_id = ?1 and item_id = 'gold' and quantity > ?3 and ${bought}`).bind(
        farmId,
        mark,
        price,
      ),
    ]);
    if (!added!.meta.changes) {
      const now = await getDb(c.env.DB).query.characters.findFirst({ where: eq(characters.farmId, farmId) });
      return now!.plots >= plot
        ? apiError(c, 409, "already_have", `You already have Plot ${plot}.`)
        : apiError(c, 409, "not_enough_gold", `You need ${price.toLocaleString("en-US")} Gold.`);
    }
    const body: PlotPurchaseResponse = { ...(await plotsView(c, farmId))!, items: await backpack(c, farmId) };
    return c.json(body, 201);
  });

  return routes;
}
