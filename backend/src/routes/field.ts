import { and, eq } from "drizzle-orm";
import type { Context } from "hono";
import { Hono } from "hono";
import { type AuthEnv, randomToken } from "../auth/session";
import { getDb } from "../db/client";
import { characters, fieldSlots, inventory } from "../db/schema";
import { dateOf } from "../game/calendar";
import { plantedWateredDays } from "../game/blessings";
import { WATER_ENERGY, fieldView, hasWithered, isSlot, needsWater, plantRefusal, waterAllPlan } from "../game/farming";
import { inventoryView } from "../game/inventory";
import { toStats } from "../game/stats";
import { apiError } from "../http/errors";
import { cropFor } from "../shared/crops";
import { ITEMS } from "../shared/items";
import type { FieldResponse, HarvestResponse, PlantingResponse, WateringResponse } from "../shared/types";

// The field, docs/specs/029-farming.md. Mounted under /api/v1/me/field, behind the session check.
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

/** The character's day and month, and the field with withered crops cleared (rule 6). */
async function loadField(c: Context<AuthEnv>, farmId: string) {
  const db = getDb(c.env.DB);
  const character = await db.query.characters.findFirst({ where: eq(characters.farmId, farmId) });
  if (!character) return null;
  const today = character.dayCount;
  const month = dateOf(today).month;
  const rows = await db.select().from(fieldSlots).where(eq(fieldSlots.farmId, farmId));
  const withered = rows.filter((r) => hasWithered(r, today, month));
  // Rule 6 is worked out when the field is read: a withered crop's row goes.
  for (const r of withered) {
    await db
      .delete(fieldSlots)
      .where(and(eq(fieldSlots.farmId, farmId), eq(fieldSlots.slot, r.slot), eq(fieldSlots.crop, r.crop)));
  }
  const kept = rows.filter((r) => !withered.includes(r));
  return { character, today, month, rows: kept, view: fieldView(kept, today, month) };
}

async function hasItem(c: Context<AuthEnv>, farmId: string, itemId: string) {
  const row = await getDb(c.env.DB).query.inventory.findFirst({
    where: and(eq(inventory.farmId, farmId), eq(inventory.itemId, itemId)),
  });
  return !!row && row.quantity >= 1;
}

async function slotFrom(c: Context<AuthEnv>): Promise<{ slot?: unknown } | null> {
  try {
    return (await c.req.json()) as { slot?: unknown };
  } catch {
    return null;
  }
}

export function fieldRoutes() {
  const routes = new Hono<AuthEnv>();

  routes.get("/", async (c) => {
    const field = await loadField(c, c.get("farmId"));
    if (!field) return apiError(c, 404, "not_found", "No character yet");
    const body: FieldResponse = { slots: field.view };
    return c.json(body);
  });

  // Rule 2: plant this season's crop in an empty slot, using one seed.
  routes.post("/plantings", async (c) => {
    const input = await slotFrom(c);
    if (!input || !isSlot(input.slot)) return apiError(c, 400, "bad_request", "Bad slot");
    const slot = input.slot;
    const farmId = c.get("farmId");
    const field = await loadField(c, farmId);
    if (!field) return apiError(c, 404, "not_found", "No character yet");
    const crop = cropFor(field.month);
    const refusal = plantRefusal({
      month: field.month,
      slotTaken: field.view[slot - 1]!.crop !== null,
      hasSeed: !!crop && (await hasItem(c, farmId, crop.seed)),
    });
    if (refusal === "no_seed") return apiError(c, 409, refusal, noSeedMessage(crop!.seed));
    if (refusal) return apiError(c, 409, refusal, MESSAGES[refusal]);

    const mark = randomToken();
    const planted = `select 1 from field_slots where farm_id = ?1 and slot = ?2 and plant_mark = ?3`;
    await c.env.DB.batch([
      // Plant only if the slot is empty and there is a seed (both read before anything changes).
      c.env.DB.prepare(
        `insert into field_slots (farm_id, slot, crop, planted_day, watered_days, last_watered_day, plant_mark)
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
    const after = (await loadField(c, farmId))!;
    if (after.rows.find((r) => r.slot === slot)?.plantMark !== mark) {
      // Something changed between the check and now: say what is true now.
      return (await hasItem(c, farmId, crop!.seed))
        ? apiError(c, 409, "slot_taken", MESSAGES.slot_taken)
        : apiError(c, 409, "no_seed", noSeedMessage(crop!.seed));
    }
    const body: PlantingResponse = { slots: after.view, items: await backpack(c, farmId) };
    return c.json(body);
  });

  // Rule 3: water one slot, or all that need it as far as energy goes, 1 energy each.
  routes.post("/waterings", async (c) => {
    const input = await slotFrom(c);
    if (!input || (input.slot !== undefined && !isSlot(input.slot))) return apiError(c, 400, "bad_request", "Bad slot");
    const farmId = c.get("farmId");
    const field = await loadField(c, farmId);
    if (!field) return apiError(c, 404, "not_found", "No character yet");
    if (!(await hasItem(c, farmId, "watering-can"))) return apiError(c, 409, "no_watering_can", MESSAGES.no_watering_can);
    const energy = field.character.energy;
    let slots: number[];
    if (input.slot === undefined) {
      if (energy < WATER_ENERGY && field.view.some(needsWater)) return apiError(c, 409, "too_tired", MESSAGES.too_tired);
      slots = waterAllPlan(field.view, energy);
    } else {
      const target = field.view[(input.slot as number) - 1]!;
      if (!needsWater(target)) return apiError(c, 409, "already_watered", MESSAGES.already_watered);
      if (energy < WATER_ENERGY) return apiError(c, 409, "too_tired", MESSAGES.too_tired);
      slots = [target.slot];
    }

    const mark = randomToken();
    // Per slot: water it if it still needs it and the energy is there, then take the energy only
    // if this request watered it. Two waterings at once never count a day or take energy twice.
    const statements = slots.flatMap((slot) => [
      c.env.DB.prepare(
        `update field_slots set watered_days = watered_days + 1, last_watered_day = ?3, water_mark = ?4
           where farm_id = ?1 and slot = ?2 and (last_watered_day is null or last_watered_day < ?3) and watered_days < 10
             and (select energy from characters where farm_id = ?1) >= ?5`,
      ).bind(farmId, slot, field.today, mark, WATER_ENERGY),
      c.env.DB.prepare(
        `update characters set energy = energy - ?4 where farm_id = ?1
           and exists (select 1 from field_slots where farm_id = ?1 and slot = ?2 and water_mark = ?3)`,
      ).bind(farmId, slot, `${mark}`, WATER_ENERGY),
    ]);
    // Marks are per request, so later slots' energy checks see the earlier slots' energy taken.
    if (statements.length) await c.env.DB.batch(statements);
    const after = (await loadField(c, farmId))!;
    const watered = after.rows.filter((r) => r.waterMark === mark).length;
    if (input.slot !== undefined && watered === 0) {
      return after.character.energy < WATER_ENERGY
        ? apiError(c, 409, "too_tired", MESSAGES.too_tired)
        : apiError(c, 409, "already_watered", MESSAGES.already_watered);
    }
    const body: WateringResponse = { slots: after.view, stats: toStats(after.character, c.get("realMonth")), watered };
    return c.json(body);
  });

  // Rule 5: harvest a ripe slot: 1 crop into the backpack, the slot empties.
  routes.post("/harvests", async (c) => {
    const input = await slotFrom(c);
    if (!input || !isSlot(input.slot)) return apiError(c, 400, "bad_request", "Bad slot");
    const slot = input.slot;
    const farmId = c.get("farmId");
    const field = await loadField(c, farmId);
    if (!field) return apiError(c, 404, "not_found", "No character yet");
    const view = field.view[slot - 1]!;
    if (!view.ripe || !view.crop) return apiError(c, 409, "not_ripe", MESSAGES.not_ripe);

    // Both statements carry the same "ripe" condition, read before anything changes.
    const ripe = `farm_id = ?1 and slot = ?2 and watered_days >= 10 and last_watered_day < ?3`;
    const [added] = await c.env.DB.batch([
      c.env.DB.prepare(
        `insert into inventory (farm_id, item_id, quantity)
           select farm_id, crop, 1 from field_slots where ${ripe}
         on conflict (farm_id, item_id) do update set quantity = quantity + 1`,
      ).bind(farmId, slot, field.today),
      c.env.DB.prepare(`delete from field_slots where ${ripe}`).bind(farmId, slot, field.today),
    ]);
    if (!added!.meta.changes) return apiError(c, 409, "not_ripe", MESSAGES.not_ripe);
    const after = (await loadField(c, farmId))!;
    const body: HarvestResponse = {
      slots: after.view,
      items: await backpack(c, farmId),
      harvested: { itemId: view.crop, quantity: 1 },
    };
    return c.json(body);
  });

  return routes;
}
