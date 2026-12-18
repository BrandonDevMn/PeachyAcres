-- Initial schema. See docs/specs/001-farming.md. Never edit this file once applied;
-- add a new migration instead.

CREATE TABLE `players` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `created_at` integer NOT NULL
);

CREATE TABLE `plots` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `player_id` text NOT NULL,
  `slot` integer NOT NULL,
  `crop_id` text,
  `planted_at` integer,
  FOREIGN KEY (`player_id`) REFERENCES `players`(`id`)
);

CREATE UNIQUE INDEX `plots_player_slot` ON `plots` (`player_id`, `slot`);

CREATE TABLE `inventory` (
  `player_id` text NOT NULL,
  `item_id` text NOT NULL,
  `quantity` integer DEFAULT 0 NOT NULL,
  PRIMARY KEY (`player_id`, `item_id`),
  FOREIGN KEY (`player_id`) REFERENCES `players`(`id`)
);
