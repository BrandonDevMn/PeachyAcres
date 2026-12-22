-- Guilds, docs/design/guilds.md. Never edit this file once applied; add a new migration instead.
-- Additive only: three new tables, unused by older code.

CREATE TABLE `guilds` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `code` text NOT NULL,
  `master_farm_id` text NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`master_farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guilds_code` ON `guilds` (`code`);
--> statement-breakpoint
CREATE TABLE `guild_members` (
  `id` text PRIMARY KEY NOT NULL,
  `guild_id` text NOT NULL,
  `farm_id` text NOT NULL,
  `joined_at` integer NOT NULL,
  FOREIGN KEY (`guild_id`) REFERENCES `guilds`(`id`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guild_members_once` ON `guild_members` (`guild_id`, `farm_id`);
--> statement-breakpoint
CREATE INDEX `guild_members_farm` ON `guild_members` (`farm_id`);
--> statement-breakpoint
CREATE TABLE `guild_chest` (
  `guild_id` text NOT NULL,
  `item_id` text NOT NULL,
  `quantity` integer NOT NULL,
  PRIMARY KEY (`guild_id`, `item_id`),
  FOREIGN KEY (`guild_id`) REFERENCES `guilds`(`id`)
);
