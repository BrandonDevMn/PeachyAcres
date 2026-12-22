-- The kitchen, eating (docs/design/kitchen.md) and smelters (docs/design/smelters.md). Never edit this
-- file once applied; add a new migration instead. Additive only: two new tables and a new, empty
-- column, all unused by older code.
-- kitchens is workbenches (0029) again. A smelter with an ore was loaded on loaded_day; the marks let
-- one D1 batch tell what this request did.

CREATE TABLE `kitchens` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `id` text NOT NULL,
  `built_at` integer NOT NULL,
  `craft_mark` text,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE TABLE `smelters` (
  `farm_id` text NOT NULL,
  `number` integer NOT NULL,
  `ore` text,
  `loaded_day` integer,
  `mark` text,
  PRIMARY KEY (`farm_id`, `number`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
ALTER TABLE `characters` ADD `meal_mark` text;
