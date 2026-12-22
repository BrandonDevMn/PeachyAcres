-- News Board jobs and hearts, docs/design/news-board.md. Never edit this file once applied; add a
-- new migration instead. Additive only: three new tables, unused by older code.
-- job_boards: the player's day the board was last filled for, and how many jobs it has ever posted
-- (which gives each job its number, and whose turn the item is).
-- The marks let one D1 batch tell what this request did.

CREATE TABLE `job_boards` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `filled_day` integer NOT NULL,
  `posted` integer NOT NULL DEFAULT 0,
  `fill_mark` text,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE TABLE `jobs` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `number` integer NOT NULL,
  `person` text NOT NULL,
  `item_id` text NOT NULL,
  `quantity` integer NOT NULL,
  `pay` integer NOT NULL,
  `posted_day` integer NOT NULL,
  `done_mark` text,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `jobs_number` ON `jobs` (`farm_id`, `number`);
--> statement-breakpoint
CREATE TABLE `town_hearts` (
  `farm_id` text NOT NULL,
  `person` text NOT NULL,
  `hearts` integer NOT NULL,
  PRIMARY KEY (`farm_id`, `person`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
