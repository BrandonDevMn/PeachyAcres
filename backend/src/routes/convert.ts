import { DEFAULT_AVATAR, CLOTHES_SLOTS } from "../shared/avatar";
import { STARTING_ITEMS } from "../game/inventory";
import { toolsOf } from "../shared/tools";

// Farmers from before a change, converted once, the first time they play after it: energy ten times bigger (PLAYER-17,
// docs/design/player.md), and clothes that are items (AVATAR-27, docs/ux/avatar.md).

const FULL = JSON.stringify(Object.fromEntries(toolsOf("watering-can").map((t) => [t.itemId, t.durability])));

const STARTER_LOOK = JSON.stringify(Object.fromEntries(CLOTHES_SLOTS.map((slot) => [slot, DEFAULT_AVATAR[slot]])));

/**
 * Energy, its maximum and the uses left in Watering cans, times ten. Its two statements go in one batch and do nothing once `energy_x10`
 * is 1, so two requests at once convert once. A can that somehow has more already stops at what a new one has.
 */
export const convertOnce = (DB: D1Database, farmId: string): D1PreparedStatement[] => [
  DB.prepare(
    `update tools set uses_left = min(uses_left * 10, (select value from json_each(?2) where key = tools.item_id))
      where farm_id = ?1 and item_id in (select key from json_each(?2)) and exists (select 1 from characters where farm_id = ?1 and energy_x10 = 0)`,
  ).bind(farmId, FULL),
  DB.prepare("update characters set energy = energy * 10, energy_max = energy_max * 10, energy_x10 = 1 where farm_id = ?1 and energy_x10 = 0").bind(farmId),
  // AVATAR-27: the starter clothes, and an outfit from when they were free goes back to them.
  DB.prepare(
    `insert into inventory (farm_id, item_id, quantity) select ?1, json_extract(value, '$.itemId'), 1 from json_each(?2)
      where exists (select 1 from characters where farm_id = ?1 and clothed = 0)
     on conflict (farm_id, item_id) do nothing`,
  ).bind(farmId, JSON.stringify(STARTING_ITEMS)),
  DB.prepare(`update characters set clothed = 1, avatar_look = json_patch(avatar_look, ?2) where farm_id = ?1 and clothed = 0`).bind(farmId, STARTER_LOOK),
];
