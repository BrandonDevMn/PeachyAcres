-- Livestock, docs/specs/048-livestock.md. Never edit this file once applied; add a new migration
-- instead. Additive only: new tables, unused by older code.
-- fed_day: the player's day (spec 019) a cow was fed for (set when they sleep by a full trough).
-- milked_day: the day it was last milked. The marks let one D1 batch tell what this request did.

CREATE TABLE `cows` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `barn` integer NOT NULL,
  `stall` integer NOT NULL CHECK (`stall` BETWEEN 1 AND 4),
  `name` text NOT NULL,
  `fed_day` integer,
  `milked_day` integer,
  `milk_mark` text,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
-- One cow per stall.
CREATE UNIQUE INDEX `cows_one_per_stall` ON `cows` (`farm_id`, `barn`, `stall`);
--> statement-breakpoint
-- A barn's trough: a row once it has been filled; `full` is 1 until the player sleeps.
CREATE TABLE `troughs` (
  `farm_id` text NOT NULL,
  `barn` integer NOT NULL,
  `full` integer NOT NULL DEFAULT 0,
  `fill_mark` text,
  PRIMARY KEY (`farm_id`, `barn`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
