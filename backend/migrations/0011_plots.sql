-- Plots, docs/specs/044-plots.md. Never edit this file once applied; add a new migration instead.
-- Additive only: two columns older code doesn't read. Everyone starts with 1 plot (the house's).
-- `plots_mark` lets the statements of one purchase batch tell that this request bought the plot.

ALTER TABLE `characters` ADD `plots` integer NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE `characters` ADD `plots_mark` text;
--> statement-breakpoint
-- Plots 2 and up. field_slots only allows slots 1 to 10 (plot 1), so bought plots live here with
-- the same columns, their slots numbered across plots (plot 2 holds 11 to 20).
CREATE TABLE `plot_slots` (
  `farm_id` text NOT NULL,
  `slot` integer NOT NULL CHECK (`slot` > 10),
  `crop` text NOT NULL,
  `planted_day` integer NOT NULL,
  `watered_days` integer NOT NULL DEFAULT 0,
  `last_watered_day` integer,
  `plant_mark` text,
  `water_mark` text,
  PRIMARY KEY (`farm_id`, `slot`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
