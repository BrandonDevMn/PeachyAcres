-- The last solitaire game each farm was paid for, docs/ux/solitaire.md (SOLI-19). Never edit this file once applied; add a new migration instead.
-- Additive only: a new table, unused by older code.

CREATE TABLE `solitaire_wins` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `game_id` text NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
