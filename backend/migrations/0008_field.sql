-- The field, docs/specs/029-farming.md. Never edit this file once applied; add a new migration
-- instead. Additive only: a new table, unused by older code. An empty slot has no row.
-- plant_mark and water_mark hold the id of the request that last planted or watered the slot,
-- so one D1 batch can tell exactly which rows it changed (see backend/src/routes/field.ts).

CREATE TABLE `field_slots` (
  `farm_id` text NOT NULL,
  `slot` integer NOT NULL CHECK (`slot` BETWEEN 1 AND 10),
  `crop` text NOT NULL,
  `planted_day` integer NOT NULL,
  `watered_days` integer NOT NULL DEFAULT 0,
  `last_watered_day` integer,
  `plant_mark` text,
  `water_mark` text,
  PRIMARY KEY (`farm_id`, `slot`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
