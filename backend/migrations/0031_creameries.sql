-- Creameries, docs/design/creameries.md. Never edit this file once applied; add a new migration instead.
-- Additive only: one new table, unused by older code. It is smelters (0030) again: one that's making
-- something was loaded on loaded_day; the mark lets one D1 batch tell what this request did.

CREATE TABLE `creameries` (
  `farm_id` text NOT NULL,
  `number` integer NOT NULL,
  `making` text,
  `loaded_day` integer,
  `mark` text,
  PRIMARY KEY (`farm_id`, `number`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
