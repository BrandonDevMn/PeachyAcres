-- The wizard's alchemy stands and magic table, docs/design/alchemy.md and magic.md. Never edit this file once applied; add a new
-- migration instead. Additive only: two new tables, and a column older code never reads.
-- alchemy_stands is smelters (0030) and magic_tables is workbenches (0029) again. rune is a tool's enchantment (MAGIC-3), null for none.

CREATE TABLE `alchemy_stands` (
  `farm_id` text NOT NULL,
  `number` integer NOT NULL,
  `making` text,
  `loaded_day` integer,
  `mark` text,
  PRIMARY KEY (`farm_id`, `number`),
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
CREATE TABLE `magic_tables` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `id` text NOT NULL,
  `built_at` integer NOT NULL,
  `craft_mark` text,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
--> statement-breakpoint
ALTER TABLE `tools` ADD COLUMN `rune` text;
--> statement-breakpoint
ALTER TABLE `guild_chest_tools` ADD COLUMN `rune` text;
