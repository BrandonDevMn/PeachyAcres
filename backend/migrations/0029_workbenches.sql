-- The workbench, docs/design/crafting.md. Never edit this file once applied; add a new migration
-- instead. Additive only: a new table, unused by older code.
-- One row per farm with a workbench. id is the build's own mark and craft_mark the last craft's, so
-- one D1 batch can tell what this request did.

CREATE TABLE `workbenches` (
  `farm_id` text PRIMARY KEY NOT NULL,
  `id` text NOT NULL,
  `built_at` integer NOT NULL,
  `craft_mark` text,
  FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
);
