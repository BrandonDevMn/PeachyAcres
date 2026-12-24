-- The mine's bosses, docs/design/mine-bosses.md. Never edit this file once applied; add a new migration instead.
-- Additive only: a new table, unused by older code.
-- cleared: the stage of the furthest boss that no longer blocks the way; 0 before the first.

CREATE TABLE `mine_bosses` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `cleared` integer NOT NULL DEFAULT 0,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
-- BOSS-3: whoever is already past a boss's stage keeps their stage. Ten catches a stage, a boss every ten stages up to 80.
insert into `mine_bosses` (`farm_id`, `cleared`)
  select `farm_id`, min(80, `catches` / 100 * 10) from `stages` where `skill` = 'mining' and `catches` >= 100;
