-- The aquarium, docs/design/aquarium.md. Never edit this file once applied; add a new migration instead.
-- Additive only: two new tables, unused by older code.
-- number and tank are always 1 for now; they leave room for more tanks later. id is the build's own mark and
-- mark the last change's, so one D1 batch can tell what this request did. A row in aquarium_fish is one fish.

CREATE TABLE `aquariums` (
  `farm_id` text NOT NULL,
  `number` integer NOT NULL,
  `id` text NOT NULL,
  `built_at` integer NOT NULL,
  `mark` text,
  PRIMARY KEY (`farm_id`, `number`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE TABLE `aquarium_fish` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `tank` integer NOT NULL,
  `item_id` text NOT NULL,
  `added_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE INDEX `aquarium_fish_farm` ON `aquarium_fish` (`farm_id`, `tank`);
