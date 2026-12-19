-- Chicken coops, docs/specs/050-chicken-coops.md. Never edit this file once applied; add a new
-- migration instead. Additive only: two columns and new tables older code doesn't read. The cows'
-- tables (0014) stay as they are; chickens get their own, the same shape.

ALTER TABLE `characters` ADD `coops` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `characters` ADD `coops_mark` text;
--> statement-breakpoint
CREATE TABLE `chickens` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `coop` integer NOT NULL,
  `nest` integer NOT NULL CHECK (`nest` BETWEEN 1 AND 4),
  `name` text NOT NULL,
  `fed_day` integer,
  `gathered_day` integer,
  `gather_mark` text,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chickens_one_per_nest` ON `chickens` (`farm_id`, `coop`, `nest`);
--> statement-breakpoint
CREATE TABLE `coop_troughs` (
  `farm_id` text NOT NULL,
  `coop` integer NOT NULL,
  `full` integer NOT NULL DEFAULT 0,
  `fill_mark` text,
  PRIMARY KEY (`farm_id`, `coop`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
