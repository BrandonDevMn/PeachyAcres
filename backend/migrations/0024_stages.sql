-- Gathering stages, docs/design/stages.md. Never edit this file once applied; add a new migration
-- instead. Additive only: a new table, unused by older code.
-- season: how many whole seasons the farm has been through (day_count / 30, never repeats), so a row
-- from an earlier season simply stops counting. catches: goes that found something in that season.

CREATE TABLE `stages` (
  `farm_id` text NOT NULL,
  `skill` text NOT NULL,
  `season` integer NOT NULL,
  `catches` integer NOT NULL,
  PRIMARY KEY (`farm_id`, `skill`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
