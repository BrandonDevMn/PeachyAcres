-- Delving, docs/design/delving.md. Never edit this file once applied; add a new migration instead.
-- Additive only: a new table, unused by older code, and an empty column.
-- delves.cleared: the deepest level won at; 0 before the first win. battles.level: the monster's level,
-- null for a battle from before there were levels.

CREATE TABLE `delves` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `cleared` integer NOT NULL DEFAULT 0,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
ALTER TABLE `battles` ADD `level` integer;
