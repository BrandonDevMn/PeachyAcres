-- Gifts between guildmates, by mail, docs/design/guilds.md (GUILD-10). Never edit this file once applied; add a new migration instead.
-- Additive only: two new tables older code never reads. gift_tools is guild_chest_tools (0034) again: a used tool keeps its row.

CREATE TABLE `gifts` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `from_name` text NOT NULL,
  `item_id` text NOT NULL,
  `quantity` integer NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE INDEX `gifts_farm` ON `gifts` (`farm_id`);
--> statement-breakpoint
CREATE TABLE `gift_tools` (
  `id` text PRIMARY KEY NOT NULL,
  `gift_id` text NOT NULL,
  `item_id` text NOT NULL,
  `uses_left` real NOT NULL,
  `rune` text,
  FOREIGN KEY (`gift_id`) REFERENCES `gifts`(`id`)
);
--> statement-breakpoint
CREATE INDEX `gift_tools_gift` ON `gift_tools` (`gift_id`);
