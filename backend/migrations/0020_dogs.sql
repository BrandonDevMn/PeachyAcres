-- Cavaliers, docs/specs/056-cavaliers.md. Never edit this file once applied; add a new migration
-- instead. Additive only: two columns and a table older code doesn't read.

ALTER TABLE `characters` ADD `dog_beds` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `characters` ADD `dog_beds_mark` text;
--> statement-breakpoint
CREATE TABLE `dogs` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `bed` integer NOT NULL,
  `name` text NOT NULL,
  `coat` text NOT NULL,
  `adventure_day` integer,
  `adventure_mark` text,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dogs_one_per_bed` ON `dogs` (`farm_id`, `bed`);
