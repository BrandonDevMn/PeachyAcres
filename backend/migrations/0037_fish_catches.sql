-- How many of each fish a farm has caught, docs/design/fishing.md (FISH-8). Never edit this file once applied; add a new migration instead.
-- Additive only: a new table, unused by older code.

CREATE TABLE `fish_catches` (
  `farm_id` text NOT NULL,
  `item_id` text NOT NULL,
  `caught` integer NOT NULL,
  PRIMARY KEY (`farm_id`, `item_id`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
