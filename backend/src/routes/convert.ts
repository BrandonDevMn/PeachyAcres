import { toolsOf } from "../shared/tools";

// PLAYER-17, docs/design/player.md: farmers from before energy grew ten times, converted once, the first time they play after it.

const FULL = JSON.stringify(Object.fromEntries(toolsOf("watering-can").map((t) => [t.itemId, t.durability])));

/**
 * Energy, its maximum and the uses left in Watering cans, times ten. Both statements go in one batch and do nothing once `energy_x10`
 * is 1, so two requests at once convert once. A can that somehow has more already stops at what a new one has.
 */
export const convertOnce = (DB: D1Database, farmId: string): D1PreparedStatement[] => [
  DB.prepare(
    `update tools set uses_left = min(uses_left * 10, (select value from json_each(?2) where key = tools.item_id))
      where farm_id = ?1 and item_id in (select key from json_each(?2)) and exists (select 1 from characters where farm_id = ?1 and energy_x10 = 0)`,
  ).bind(farmId, FULL),
  DB.prepare("update characters set energy = energy * 10, energy_max = energy_max * 10, energy_x10 = 1 where farm_id = ?1 and energy_x10 = 0").bind(farmId),
];
