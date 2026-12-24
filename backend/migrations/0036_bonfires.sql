-- The bonfire, docs/design/bonfire.md. Never edit this file once applied; add a new migration instead.
-- Additive only: a new table, unused by older code. id is the build's own mark, so one D1 batch can tell what this request did.

CREATE TABLE `bonfires` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `id` text NOT NULL,
  `built_at` integer NOT NULL,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
