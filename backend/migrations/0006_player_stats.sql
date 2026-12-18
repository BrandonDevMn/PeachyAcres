-- Energy and health, docs/specs/018-energy-health.md. Never edit this file once applied; add a new
-- migration instead. Additive only: old code ignores the new columns, and every existing
-- character gets 10 of 10 from the defaults (compatibility rules 3 and 4).

ALTER TABLE `characters` ADD COLUMN `energy` integer NOT NULL DEFAULT 10;
ALTER TABLE `characters` ADD COLUMN `energy_max` integer NOT NULL DEFAULT 10;
ALTER TABLE `characters` ADD COLUMN `health` integer NOT NULL DEFAULT 10;
ALTER TABLE `characters` ADD COLUMN `health_max` integer NOT NULL DEFAULT 10;
