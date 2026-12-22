-- Tool durability and picks, docs/design/skills.md (SKILL-11 to SKILL-13). Never edit this file once
-- applied; add a new migration instead. Additive only: three new tables, unused by older code. The
-- Bag's and the chest's stacks still hold how many there are; a tool with no row here is new.

CREATE TABLE `tools` (
  `id` text PRIMARY KEY NOT NULL,
  `farm_id` text NOT NULL,
  `item_id` text NOT NULL,
  `uses_left` integer NOT NULL,
  `wear_mark` text,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE INDEX `tools_farm` ON `tools` (`farm_id`);
--> statement-breakpoint
CREATE TABLE `tool_picks` (
  `farm_id` text NOT NULL,
  `kind` text NOT NULL,
  `item_id` text,
  `tool_id` text,
  PRIMARY KEY (`farm_id`, `kind`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE TABLE `guild_chest_tools` (
  `id` text PRIMARY KEY NOT NULL,
  `guild_id` text NOT NULL,
  `item_id` text NOT NULL,
  `uses_left` integer NOT NULL,
  FOREIGN KEY (`guild_id`) REFERENCES `guilds`(`id`)
);
--> statement-breakpoint
CREATE INDEX `guild_chest_tools_guild` ON `guild_chest_tools` (`guild_id`);
