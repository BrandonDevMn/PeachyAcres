import { peachies } from "../shared/money";
import { and, eq } from "drizzle-orm";
import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { getDb } from "../db/client";
import { characters, fieldSlots, inventory, plotSlots } from "../db/schema";
import { dateOf } from "../game/calendar";
import { plantedWateredDays } from "../game/blessings";
import { DAYS_TO_RIPEN, fieldView, isPlot, isSlot, needsWater, plantRefusal, plotCounts, plotPrice, storedSlot, waterAllPlan } from "../game/farming";
import { inventoryView } from "../game/inventory";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { type Crop, cropById, cropFor, growsIn } from "../shared/crops";
import { ITEMS } from "../shared/items";
import type { Month, FieldAllAction, FieldAllResponse, FieldResponse, FieldSlot, HarvestResponse, PlantingResponse, PlotPurchaseResponse, PlotsResponse, WateringResponse } from "../shared/types";
import { type HeldTool, breakIfSpent, hasUses, needTool, toolsAfter, wear, wearFirst, worn } from "./tools";
import { wateringXp } from "../game/skills";
import { progressAfter, levelNow, totalXp, xpStatement } from "./skills";
import { harvestRoll } from "../game/farming";
import type { RandomInt } from "../game/character";

// The field, docs/design/farming.md. Mounted under /api/v1/me/field, behind the session check.
// Every change is one D1 batch (one transaction). Statements that depend on an earlier one in the
// same batch check a "mark": a random id this request wrote into the rows it changed.

const MESSAGES = {
  out_of_season: "Nothing new can be planted in Winter.",
  slot_taken: "Something is already growing there.",
  no_watering_can: "You need a watering can. Petunia has one for you in Peachyville.",
  already_watered: "Already watered today.",
  too_tired: "Too tired to water.",
  too_tired_to_plant: "Too tired to plant.",
  too_tired_to_harvest: "Too tired to harvest.",
  not_ripe: "Not ripe yet.",
  field_changed: "Your field just changed. Try again.",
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

/** The character's day and month, and one plot. */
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
  return { character, today, month, rows, plot, view: fieldView(rows, today, plot) };
}

async function hasItem(c: Context<AuthEnv>, farmId: string, itemId: string) {
  const row = await getDb(c.env.DB).query.inventory.findFirst({
    where: and(eq(inventory.farmId, farmId), eq(inventory.itemId, itemId)),
  });
  return !!row && row.quantity >= 1;
}

async function slotFrom(c: Context<AuthEnv>): Promise<{ slot?: unknown; plot?: unknown; crop?: unknown } | null> {
  try {
    return (await c.req.json()) as { slot?: unknown; plot?: unknown; crop?: unknown };
  } catch {
    return null;
  }
}

/** FARM-5: the crop asked for; the season's own when none is (older pages, BE-7); "bad" if it isn't one. */
function cropAsked(crop: unknown, month: Month): Crop | null | "bad" {
  if (crop === undefined) return cropFor(month);
  return (typeof crop === "string" && cropById(crop)) || "bad";
}
const outOfSeason = (month: Month) => (cropFor(month) ? "That can't be planted this season." : MESSAGES.out_of_season);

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

  // FARM-5: plant a crop that grows now in an empty slot, using one seed.
  routes.post("/plantings", async (c) => {
    const input = await slotFrom(c);
    if (!input || !isSlot(input.slot)) return apiError(c, 400, "bad_request", "Bad slot");
    const farmId = c.get("farmId");
    const field = await plotField(c, farmId, input.plot);
    if (field instanceof Response) return field;
    const local = input.slot;
    const slot = storedSlot(field.plot, local);
    const crop = cropAsked(input.crop, field.month);
    if (crop === "bad") return apiError(c, 400, "bad_request", "Bad crop");
    const refusal = plantRefusal({
      crop,
      month: field.month,
      slotTaken: field.view[local - 1]!.crop !== null,
      hasSeed: !!crop && (await hasItem(c, farmId, crop.seed)),
    });
    if (refusal === "no_seed") return apiError(c, 409, refusal, noSeedMessage(crop!.seed));
    if (refusal === "out_of_season") return apiError(c, 409, refusal, outOfSeason(field.month));
    if (refusal) return apiError(c, 409, refusal, MESSAGES[refusal]);
    const can = await needTool(c, farmId, "watering-can", "no_watering_can", MESSAGES.no_watering_can);
    if (can instanceof Response) return can;
    if (field.character.energy < can.energyPerGo) return apiError(c, 409, "too_tired", MESSAGES.too_tired_to_plant);

    const mark = randomToken();
    const T = tableOf(field.plot);
    const planted = `select 1 from ${T} where farm_id = ?1 and slot = ?2 and plant_mark = ?3`;
    await c.env.DB.batch([
      // Plant only if the slot is empty and there is a seed, the energy and a use of the can (all read before anything changes).
      c.env.DB.prepare(
        `insert into ${T} (farm_id, slot, crop, planted_day, watered_days, last_watered_day, plant_mark)
           select ?1, ?2, ?4, ?5, ?7, null, ?3
           where exists (select 1 from inventory where farm_id = ?1 and item_id = ?6 and quantity >= 1) and (select energy from characters where farm_id = ?1) >= ?8 and ${hasUses(can)}
         on conflict (farm_id, slot) do nothing`,
      ).bind(farmId, slot, mark, crop!.id, field.today, crop!.seed, plantedWateredDays(c.get("realMonth")), can.energyPerGo),
      c.env.DB.prepare(`update characters set energy = energy - ?4 where farm_id = ?1 and exists (${planted})`).bind(farmId, slot, mark, can.energyPerGo),
      wear(c, farmId, can, 1, `exists (${planted})`, slot, mark), // SKILL-11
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
      ...breakIfSpent(c, farmId, can),
    ]);
    const after = (await loadField(c, farmId, field.plot))!;
    if (after.rows.find((r) => r.slot === slot)?.plantMark !== mark) {
      // Something changed between the check and now: say what is true now.
      if (after.character.energy < can.energyPerGo) return apiError(c, 409, "too_tired", MESSAGES.too_tired_to_plant);
      return (await hasItem(c, farmId, crop!.seed))
        ? after.view[local - 1]!.crop === null
          ? apiError(c, 409, "field_changed", MESSAGES.field_changed) // the can's last use went somewhere else
          : apiError(c, 409, "slot_taken", MESSAGES.slot_taken)
        : apiError(c, 409, "no_seed", noSeedMessage(crop!.seed));
    }
    const body: PlantingResponse = { slots: after.view, plot: field.plot, stats: toStats(after.character, c.get("realMonth")), items: await backpack(c, farmId), ...(await toolsAfter(c, farmId, can)) };
    return c.json(body);
  });

  // Rule 3: water one slot, or all that need it as far as energy goes.
  routes.post("/waterings", async (c) => {
    const input = await slotFrom(c);
    if (!input || (input.slot !== undefined && !isSlot(input.slot))) return apiError(c, 400, "bad_request", "Bad slot");
    const farmId = c.get("farmId");
    const field = await plotField(c, farmId, input.plot);
    if (field instanceof Response) return field;
    const can = await needTool(c, farmId, "watering-can", "no_watering_can", MESSAGES.no_watering_can); // FARM-11
    if (can instanceof Response) return can;
    const energy = field.character.energy;
    let slots: number[];
    if (input.slot === undefined) {
      if (energy < can.energyPerGo && field.view.some(needsWater)) return apiError(c, 409, "too_tired", MESSAGES.too_tired);
      slots = waterAllPlan(field.view, energy, can.energyPerGo).slice(0, can.usesLeft).map((local) => storedSlot(field.plot, local));
    } else {
      const target = field.view[(input.slot as number) - 1]!;
      if (!needsWater(target)) return apiError(c, 409, "already_watered", MESSAGES.already_watered);
      if (energy < can.energyPerGo) return apiError(c, 409, "too_tired", MESSAGES.too_tired);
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
             and (select energy from characters where farm_id = ?1) >= ?5 and ${hasUses(can)}`,
      ).bind(farmId, slot, field.today, mark, can.energyPerGo),
      c.env.DB.prepare(
        `update characters set energy = energy - ?4 where farm_id = ?1
           and exists (select 1 from ${T} where farm_id = ?1 and slot = ?2 and water_mark = ?3)`,
      ).bind(farmId, slot, `${mark}`, can.energyPerGo),
      // docs/design/skills.md: Farming XP for each slot this request watered.
      xpStatement(c, farmId, "farming", wateringXp(can), `exists (select 1 from ${T} where farm_id = ?1 and slot = ?3 and water_mark = ?4)`, slot, mark),
      wear(c, farmId, can, 1, `exists (select 1 from ${T} where farm_id = ?1 and slot = ?2 and water_mark = ?3)`, slot, mark), // SKILL-14
    ]);
    // Marks are per request, so later slots' energy checks see the earlier slots' energy taken.
    if (statements.length) await c.env.DB.batch([...statements, ...breakIfSpent(c, farmId, can)]);
    const after = (await loadField(c, farmId, field.plot))!;
    const watered = after.rows.filter((r) => r.waterMark === mark).length;
    if (input.slot !== undefined && watered === 0) {
      return after.character.energy < can.energyPerGo
        ? apiError(c, 409, "too_tired", MESSAGES.too_tired)
        : apiError(c, 409, "already_watered", MESSAGES.already_watered);
    }
    const body: WateringResponse = {
      slots: after.view,
      plot: field.plot,
      stats: toStats(after.character, c.get("realMonth")),
      watered,
      ...(await progressAfter(c, farmId, "farming", before)),
      ...(await toolsAfter(c, farmId, can)),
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

    // FARM-8: a Watering can and its energy, like watering.
    const can = await needTool(c, farmId, "watering-can", "no_watering_can", MESSAGES.no_watering_can);
    if (can instanceof Response) return can;
    if (field.character.energy < can.energyPerGo) return apiError(c, 409, "too_tired", MESSAGES.too_tired_to_harvest);

    // docs/design/skills.md: the Farming roll can make it an abundant harvest (2 crops on its d3 of 3).
    const { d3, crops } = harvestRoll(randomInt, await levelNow(c, farmId, "farming"), can.bonus);
    // The can's wear goes first, only with the slot ripe and the energy there; the rest check its mark.
    const mark = randomToken();
    const ripe = `farm_id = ?1 and slot = ?3 and watered_days >= 10 and last_watered_day < ?4`;
    const T = tableOf(field.plot);
    const [taken] = await c.env.DB.batch([
      wearFirst(c, farmId, can, mark, `exists (select 1 from ${T} where ${ripe}) and (select energy from characters where farm_id = ?1) >= ?5`, slot, field.today, can.energyPerGo),
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select farm_id, crop, ?5 from ${T} where ${ripe} and ${worn(can, "?2")}
         on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
      ).bind(farmId, mark, slot, field.today, crops),
      c.env.DB.prepare(`delete from ${T} where ${ripe} and ${worn(can, "?2")}`).bind(farmId, mark, slot, field.today),
      c.env.DB.prepare(`update characters set energy = energy - ?3 where farm_id = ?1 and ${worn(can, "?2")}`).bind(farmId, mark, can.energyPerGo),
      ...breakIfSpent(c, farmId, can),
    ]);
    if (!taken!.meta.changes) return apiError(c, 409, "not_ripe", MESSAGES.not_ripe);
    const after = (await loadField(c, farmId, field.plot))!;
    const body: HarvestResponse = {
      slots: after.view,
      plot: field.plot,
      items: await backpack(c, farmId),
      harvested: { itemId: view.crop, quantity: crops },
      abundant: d3 !== null,
      stats: toStats(after.character, c.get("realMonth")),
      ...(await toolsAfter(c, farmId, can)),
    };
    return c.json(body);
  });

  // FARM-10: one action on every plot, in one batch. The first statement claims it: it leaves this
  // request's mark on the character only if every slot is still as it was read (and the energy or
  // seeds are there); the others run only with that mark, so it all happens or none of it does.
  routes.post("/all", async (c) => {
    const input = (await slotFrom(c)) as { action?: unknown; crop?: unknown } | null;
    const action = input?.action;
    if (!isFieldAll(action)) return apiError(c, 400, "bad_request", "Bad action");
    const farmId = c.get("farmId");
    const field = await loadField(c, farmId);
    if (!field) return apiError(c, 404, "not_found", "No character yet");
    const { today } = field;
    const targets = (wanted: (slot: FieldSlot) => boolean) =>
      everyPlot(field).flatMap(({ plot, slots }) => slots.filter(wanted).map((s) => ({ slot: storedSlot(plot, s.slot), crop: s.crop })));

    const DB = c.env.DB;
    const mark = randomToken();
    const claimed = "exists (select 1 from characters where farm_id = ?1 and plots_mark = ?2)";
    const listed = "slot in (select value from json_each(?3))";
    /** Rows among the listed slots that match, in both tables. */
    const rows = (when: string) =>
      `(select count(*) from (select * from field_slots where farm_id = ?1 union all select * from plot_slots where farm_id = ?1) where ${listed} and ${when})`;
    const claim = (n: number, slots: string, when: string, energy = 0) =>
      DB.prepare(
        `update characters set plots_mark = ?2, energy = energy - ?6 where farm_id = ?1 and day_count = ?4 and energy >= ?6 and ${when}`,
      ).bind(farmId, mark, slots, today, n, energy);
    /** One statement for each table the slots live in. */
    const both = (sql: (table: string) => string, ...binds: unknown[]) => ["field_slots", "plot_slots"].map((T) => DB.prepare(sql(T)).bind(farmId, mark, ...binds));

    let statements: D1PreparedStatement[];
    let count: number;
    let can: HeldTool | null = null;
    let crops = 0;
    const before = action === "water" ? await totalXp(c, farmId, "farming") : 0;

    if (action === "plant") {
      const crop = cropAsked(input!.crop, field.month);
      if (crop === "bad") return apiError(c, 400, "bad_request", "Bad crop");
      if (!crop || !growsIn(crop, field.month)) return apiError(c, 409, "out_of_season", outOfSeason(field.month));
      const empty = targets((s) => s.crop === null);
      if (empty.length === 0) return apiError(c, 409, "slot_taken", MESSAGES.slot_taken);
      const seeds = (await backpack(c, farmId)).find((i) => i.itemId === crop.seed)?.quantity ?? 0;
      if (seeds === 0) return apiError(c, 409, "no_seed", noSeedMessage(crop.seed));
      const held = await needTool(c, farmId, "watering-can", "no_watering_can", MESSAGES.no_watering_can); // FARM-5
      if (held instanceof Response) return held;
      can = held;
      // FARM-10: as many as the seeds, energy and the can cover.
      const able = Math.min(can.usesLeft, Math.floor(field.character.energy / can.energyPerGo));
      if (able === 0) return apiError(c, 409, "too_tired", MESSAGES.too_tired_to_plant);
      const chosen = empty.slice(0, Math.min(seeds, able)).map((t) => t.slot);
      count = chosen.length;
      const slots = JSON.stringify(chosen);
      statements = [
        DB.prepare(
          `update characters set plots_mark = ?2, energy = energy - ?7 where farm_id = ?1 and day_count = ?4 and energy >= ?7 and ${rows("1")} = 0
             and exists (select 1 from inventory where farm_id = ?1 and item_id = ?5 and quantity >= ?6) and ${hasUses(can, count)}`,
        ).bind(farmId, mark, slots, today, crop.seed, count, count * can.energyPerGo),
        ...both(
          (T) => `insert into ${T} (farm_id, slot, crop, planted_day, watered_days, last_watered_day, plant_mark)
                    select ?1, value, ?4, ?5, ?6, null, ?2 from json_each(?3) where ${T === "field_slots" ? "value <= 10" : "value > 10"} and ${claimed}`,
          slots, crop.id, today, plantedWateredDays(c.get("realMonth")),
        ),
        // The last seeds' row is deleted before subtracting (the inventory never holds a 0).
        DB.prepare(`delete from inventory where farm_id = ?1 and item_id = ?3 and quantity = ?4 and ${claimed}`).bind(farmId, mark, crop.seed, count),
        DB.prepare(`update inventory set quantity = quantity - ?4 where farm_id = ?1 and item_id = ?3 and quantity > ?4 and ${claimed}`).bind(farmId, mark, crop.seed, count),
      ];
    } else if (action === "water") {
      const held = await needTool(c, farmId, "watering-can", "no_watering_can", MESSAGES.no_watering_can); // FARM-11
      if (held instanceof Response) return held;
      can = held;
      const dry = targets(needsWater).map((t) => t.slot);
      if (dry.length === 0) return apiError(c, 409, "already_watered", MESSAGES.already_watered);
      // FARM-10, SKILL-14: as many as energy and the can cover, Plot 1 first.
      const thirsty = dry.slice(0, Math.min(can.usesLeft, Math.floor(field.character.energy / can.energyPerGo)));
      count = thirsty.length;
      if (count === 0) return apiError(c, 409, "too_tired", MESSAGES.too_tired);
      const cost = count * can.energyPerGo;
      const slots = JSON.stringify(thirsty);
      statements = [
        claim(count, slots, `${rows(`(last_watered_day is null or last_watered_day < ?4) and watered_days < ${DAYS_TO_RIPEN}`)} = ?5 and ${hasUses(can, count)}`, cost),
        ...both((T) => `update ${T} set watered_days = watered_days + 1, last_watered_day = ?4, water_mark = ?2 where farm_id = ?1 and ${listed} and ${claimed}`, slots, today),
        // docs/design/skills.md: Farming XP for each slot watered.
        xpStatement(c, farmId, "farming", count * wateringXp(can), "exists (select 1 from characters where farm_id = ?1 and plots_mark = ?3)", mark),
      ];
    } else {
      const ready = targets((s) => s.ripe);
      if (ready.length === 0) return apiError(c, 409, "not_ripe", MESSAGES.not_ripe);
      const held = await needTool(c, farmId, "watering-can", "no_watering_can", MESSAGES.no_watering_can); // FARM-8
      if (held instanceof Response) return held;
      can = held;
      const ripe = ready.slice(0, Math.min(can.usesLeft, Math.floor(field.character.energy / can.energyPerGo)));
      count = ripe.length;
      if (count === 0) return apiError(c, 409, "too_tired", MESSAGES.too_tired_to_harvest);
      // docs/design/skills.md: each slot makes its own roll.
      const level = await levelNow(c, farmId, "farming");
      const got: Record<string, number> = {};
      for (const { crop } of ripe) {
        const n = harvestRoll(randomInt, level, can.bonus).crops;
        got[crop!] = (got[crop!] ?? 0) + n;
        crops += n;
      }
      const slots = JSON.stringify(ripe.map((t) => t.slot));
      statements = [
        claim(count, slots, `${rows(`watered_days >= ${DAYS_TO_RIPEN} and last_watered_day < ?4`)} = ?5 and ${hasUses(can, count)}`, count * can.energyPerGo),
        DB.prepare(
          `insert into inventory (farm_id, item_id, quantity) select ?1, key, value from json_each(?3) where ${claimed}
           on conflict (farm_id, item_id) do update set quantity = quantity + excluded.quantity`,
        ).bind(farmId, mark, JSON.stringify(got)),
        ...both((T) => `delete from ${T} where farm_id = ?1 and ${listed} and ${claimed}`, slots),
      ];
    }

    if (can) statements.push(wear(c, farmId, can, count, "exists (select 1 from characters where farm_id = ?1 and plots_mark = ?2)", mark), ...breakIfSpent(c, farmId, can));
    const [claiming] = await DB.batch(statements);
    if (!claiming!.meta.changes) return apiError(c, 409, "field_changed", MESSAGES.field_changed);
    const after = (await loadField(c, farmId))!;
    const body: FieldAllResponse = {
      plots: everyPlot(after).map(({ plot, slots }) => ({ plot, ...plotCounts(slots), slots })),
      items: await backpack(c, farmId),
      stats: toStats(after.character, c.get("realMonth")),
      slots: count,
      crops,
      ...(action === "water" ? await progressAfter(c, farmId, "farming", before) : {}),
      ...(can ? await toolsAfter(c, farmId, can) : {}),
    };
    return c.json(body);
  });

  return routes;
}

const isFieldAll = (action: unknown): action is FieldAllAction => action === "plant" || action === "water" || action === "harvest";

/** Every plot the player owns, with its 10 slots. */
const everyPlot = (field: NonNullable<Awaited<ReturnType<typeof loadField>>>) =>
  Array.from({ length: field.character.plots }, (_, i) => ({ plot: i + 1, slots: fieldView(field.rows, field.today, i + 1) }));

// Plots, docs/design/farming.md. Mounted at /api/v1/me/plots.

async function plotsView(c: Context<AuthEnv>, farmId: string): Promise<PlotsResponse | null> {
  const field = await loadField(c, farmId);
  if (!field) return null;
  const owned = field.character.plots;
  const plots = Array.from({ length: owned }, (_, i) => ({ plot: i + 1, ...plotCounts(fieldView(field.rows, field.today, i + 1)) }));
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
  // and the Peachies go in one batch: the plot first (only with the Peachies there and the count still
  // one less), then the Peachies, only if this request's mark is on the character.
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
      // The last Peachies' row is deleted before subtracting (the inventory never holds a 0).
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
        : apiError(c, 409, "not_enough_gold", `You need ${peachies(price)}.`);
    }
    const body: PlotPurchaseResponse = { ...(await plotsView(c, farmId))!, items: await backpack(c, farmId) };
    return c.json(body, 201);
  });

  return routes;
}
