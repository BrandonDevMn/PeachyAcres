-- Community Center and Mailbox, docs/specs/043-community-center.md. Never edit this file once
-- applied; add a new migration instead. Additive only: new tables, unused by older code.

-- One row per week (Monday 00:00 UTC, in ms). Made by the first call of the week; `settled` marks
-- that its medal letters were written. `after_miss` is 1 when this week restarted the loop.
CREATE TABLE `community_weeks` (
  `week_start` integer PRIMARY KEY NOT NULL,
  `loop` integer NOT NULL,
  `step` integer NOT NULL,
  `item_id` text NOT NULL,
  `goal` integer NOT NULL,
  `after_miss` integer NOT NULL DEFAULT 0,
  `settled` integer NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE `community_gifts` (
  `id` text PRIMARY KEY NOT NULL,
  `week_start` integer NOT NULL,
  `farm_id` text NOT NULL,
  `quantity` integer NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE INDEX `community_gifts_week` ON `community_gifts` (`week_start`, `farm_id`);
--> statement-breakpoint
-- A medal letter: one per farm per week at most (no duplicate awards).
CREATE TABLE `mail` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `week_start` integer NOT NULL,
  `place` integer NOT NULL,
  `item_id` text NOT NULL,
  `quantity` integer NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mail_one_per_week` ON `mail` (`farm_id`, `week_start`);
