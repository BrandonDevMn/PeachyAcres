-- Hay There at The Lucky Peach, docs/design/hay-there.md. Never edit this file once applied; add a new
-- migration instead. Additive only: a new table, unused by older code.
-- One row per farm: the run that's been paid for and hasn't been paid out.

CREATE TABLE `hay_runs` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `id` text NOT NULL,
  `started_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
