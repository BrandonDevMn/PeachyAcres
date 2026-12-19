-- Lola McLucky's casino, docs/specs/055-lola-casino.md. Never edit this file once applied; add a new
-- migration instead. Additive only: a new table and a column older code doesn't read.

ALTER TABLE `characters` ADD `casino_mark` text;
--> statement-breakpoint

CREATE TABLE `blackjack_hands` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `deck` text NOT NULL,
  `player` text NOT NULL,
  `dealer` text NOT NULL,
  `status` text NOT NULL,
  `turn` integer NOT NULL DEFAULT 0,
  `mark` text,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blackjack_one_open_hand` ON `blackjack_hands` (`farm_id`) WHERE `status` = 'active';
