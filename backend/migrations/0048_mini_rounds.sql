-- Mini games, docs/design/mini-games.md. Never edit this file once applied; add a new migration instead.
-- Additive only: a new table, unused by older code.
-- One row per farm: the round that's been paid for and rolled, and hasn't been finished. `finds` is JSON: what each go found.

CREATE TABLE `mini_rounds` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `id` text NOT NULL,
  `skill` text NOT NULL,
  `stage` integer NOT NULL,
  `finds` text NOT NULL,
  `started_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
