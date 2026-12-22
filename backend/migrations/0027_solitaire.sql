-- Solitaire at The Lucky Peach, docs/design/casino.md (CASINO-9 to CASINO-13). Never edit this file
-- once applied; add a new migration instead. Additive only: a new table, unused by older code.
-- One row per farm: the game that's been paid for and not won yet. The cards stay on the phone.

CREATE TABLE `solitaire_games` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `id` text NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
