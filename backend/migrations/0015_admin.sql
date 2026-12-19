-- Admin panel, docs/specs/051-admin-panel.md. Never edit this file once applied; add a new
-- migration instead. Additive only: new tables, unused by older code.
-- Admins are set here, on the server, never from a screen. The first is the user's own farm
-- (character "brandon04", checked live 2026-12-19); on any other database this adds nobody.

CREATE TABLE `admins` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
-- Every add and remove an admin makes. Kept when either farm is deleted (names are copied in).
CREATE TABLE `admin_log` (
  `id` text PRIMARY KEY NOT NULL,
  `admin_farm_id` text NOT NULL,
  `admin_name` text NOT NULL,
  `player_farm_id` text NOT NULL,
  `player_name` text NOT NULL,
  `item_id` text NOT NULL,
  `change` integer NOT NULL,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `admin_log_time` ON `admin_log` (`created_at`);
--> statement-breakpoint
INSERT INTO `admins` (`farm_id`, `created_at`)
  SELECT `farm_id`, 1797700000000 FROM `characters` WHERE `user_name_key` = 'brandon04';
